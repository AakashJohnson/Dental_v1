import InspectionSession from '../models/InspectionSession.js';
import InspectionEvent from '../models/InspectionEvent.js';
import EquipmentRequirement from '../models/EquipmentRequirement.js';
import InspectionProforma from '../models/InspectionProforma.js';
import Application from '../models/Application.js';
import College from '../models/College.js';
import { calculateInspectionScore } from './scoring.service.js';
import { generateInspectionReport } from './llm.service.js';
import { runComplianceEngine, riskScore, severityBand, suggestEcOutcome } from './compliance.service.js';
import { resolveNorms, purposeForWorkflow, minForKey } from './norm.service.js';
import { mockDetect } from './mock-detection.service.js';
import Faculty from '../models/Faculty.js';

// Aggregate detected counts: prefer client-captured peak summaryCounts; back
// them with whether any detection event supports each requirement.
async function aggregateCounts(session) {
  const claimed = session.summaryCounts || {};
  const agg = await InspectionEvent.aggregate([
    { $match: { sessionId: session._id, eventType: 'detect', requirementKey: { $ne: null } } },
    { $group: { _id: '$requirementKey', n: { $sum: 1 } } },
  ]);
  const detectedKeys = new Set(agg.map((a) => a._id));
  const counts = {};
  Object.keys(claimed).forEach((k) => {
    counts[k] = detectedKeys.has(k) || Number(claimed[k]) > 0 ? Number(claimed[k] || 0) : 0;
  });
  // Ensure any requirement seen in events but not in claimed is represented.
  agg.forEach((a) => { if (counts[a._id] == null) counts[a._id] = 0; });
  return counts;
}

export async function runAiAnalysis(sessionId) {
  const session = await InspectionSession.findById(sessionId);
  if (!session) throw new Error('Inspection session not found');

  const requirements = await EquipmentRequirement.find({ isActive: true }).sort({ order: 1 }).lean();
  const counts = await aggregateCounts(session);

  const proforma = await InspectionProforma.findOne({ applicationId: session.applicationId }).lean();
  const intake = proforma?.intake || 100;
  const purpose = purposeForWorkflow(session.workflowKey);

  // Intake-scaled minimums (A3 · B2) for the raw AI-detection checklist.
  const { rules } = await resolveNorms({ intake, purpose });
  const minOverrides = Object.fromEntries(
    requirements.map((r) => [r.key, minForKey(rules, r.key)]).filter(([, v]) => v != null)
  );
  const aiDetection = calculateInspectionScore(requirements, counts, minOverrides);

  // B3 — unified compliance engine: severity classes + risk score + suggested EC outcome.
  const application = session.applicationId ? await Application.findById(session.applicationId).select('collegeId workflowKey complianceRound').lean() : null;
  const college = application?.collegeId ? await College.findById(application.collegeId).select('status detectionScenario name').lean() : null;
  const isRecognised = college?.status === 'Recognised';

  // C4 — MOCKED DantaDrishti detection (behind the service boundary). Scenario
  // comes from the college so the demo can show a clean pass or a deficiency case.
  // C8 — ghost-faculty: any national Faculty also appointed at ANOTHER college.
  let ghostFacultyNames = [];
  if (college?._id) {
    const shared = await Faculty.find({ 'appointments.collegeId': college._id }).select('name appointments').lean();
    ghostFacultyNames = shared
      .filter((f) => (f.appointments || []).some((a) => String(a.collegeId) !== String(college._id)))
      .map((f) => ({
        name: f.name,
        alsoAt: (f.appointments || []).filter((a) => String(a.collegeId) !== String(college._id)).map((a) => String(a.collegeId)),
      }));
  }
  const mock = await mockDetect({
    collegeId: String(college?._id || session.collegeId || session._id),
    scenario: college?.detectionScenario || 'clean',
    intake,
    purpose,
    ghostFacultyNames,
  });
  // Merge mocked detection counts into the camera counts the engine consumes.
  Object.assign(counts, mock.counts);

  const engine = await runComplianceEngine({
    proformaData: proforma?.data || {},
    intake,
    aiCounts: counts,
    workflowKey: session.workflowKey,
    isRecognised,
    round: (application?.complianceRound || 0) + 1,
  });
  // Fold mocked-detection integrity findings into the deficiency set.
  if (mock.findings.opdCensus.mismatchFlag) {
    engine.deficiencies.push({ section: 'Clinical Material (mock AI)', label: `OPD census mismatch: ${mock.findings.opdCensus.registered} registered vs ${mock.findings.opdCensus.departmentSeen} seen in departments`, severity: 'integrity', clause: 'Proforma III', required: mock.findings.opdCensus.required, available: mock.findings.opdCensus.departmentSeen, mock: true });
  }
  if (mock.findings.facultyAttendance.absentBothDays > 0) {
    engine.deficiencies.push({ section: 'Faculty Attendance (mock AI)', label: `${mock.findings.facultyAttendance.absentBothDays} faculty absent on BOTH inspection days`, severity: 'gross', clause: 'Annexure III', required: mock.findings.facultyAttendance.required, available: mock.findings.facultyAttendance.presentBothDays, mock: true });
  }
  if (mock.findings.ghostFaculty.flagged) {
    engine.deficiencies.push({ section: 'Integrity — Ghost Faculty (mock AI)', label: `${mock.findings.ghostFaculty.duplicates.length} faculty also appointed at another college`, severity: 'integrity', clause: 'Integrity', mock: true });
  }
  for (const [k, label] of [['cctv', 'CCTV'], ['biometric', 'Biometric attendance'], ['stpIncinerator', 'STP/Incinerator'], ['fireSafety', 'Fire & Safety']]) {
    if (!mock.findings.infra[k]) engine.deficiencies.push({ section: 'Mandatory Infra (mock AI)', label: `${label} not detected`, severity: 'major', clause: 'Proforma 12–29', mock: true });
  }
  // Recompute risk/band/verdict/outcome after folding in the mocked findings.
  engine.riskScore = riskScore(engine.deficiencies);
  engine.severityBand = severityBand(engine.deficiencies);
  engine.suggestedOutcome = suggestEcOutcome({ band: engine.severityBand, isRecognised, round: (application?.complianceRound || 0) + 1 });
  engine.verdict = ['gross', 'integrity'].includes(engine.severityBand)
    ? 'Deficient'
    : ['major', 'minor'].includes(engine.severityBand)
      ? 'Conditional'
      : 'Recommended';
  const equip = engine.equipment;
  const anomalies = equip.anomalies;

  const report = await generateInspectionReport({
    workflowKey: session.workflowKey,
    intake,
    score: equip.score,
    verdict: equip.verdict,
    equip,
  });

  session.aiAnalysis = {
    counts,
    anomalies,
    frameCount: await InspectionEvent.countDocuments({ sessionId: session._id, eventType: 'detect' }),
    engine: session.aiAnalysis?.engine || 'browser-cocossd',
    // C4 — mocked detection points + exceptions routed to humans (FR-AI-11).
    // `mock: true` everywhere so the UI renders a "Simulated" badge.
    mockDetection: { mock: true, scenario: mock.scenario, findings: mock.findings, exceptions: mock.exceptions },
    generatedAt: new Date(),
  };
  session.aiReport = {
    recommendation: report.recommendation,
    narrative: report.narrative,
    summary: report.summary,
    defects: report.defects,
    model: report.model,
    generatedAt: new Date(),
  };
  // Department-wise equipment compliance — the observer reviews this exact view.
  session.equipmentReview = {
    intake,
    score: equip.score,
    verdict: equip.verdict,
    criticalMissing: equip.criticalMissing,
    weightMet: equip.weightMet,
    weightTotal: equip.weightTotal,
    departments: equip.departments,
    deficiencies: equip.deficiencies,
    generatedAt: new Date(),
  };
  session.score = equip.score;
  // Headline verdict reflects the unified severity model (gross/integrity → Deficient),
  // not just the equipment percentage — so a clean-looking equipment score can't
  // mask an integrity failure (B3).
  session.verdict = engine.verdict;
  session.weightedGot = equip.weightMet;
  session.weightedTotal = equip.weightTotal;
  session.checklistResult = aiDetection.checklistResult;
  session.summaryCounts = counts;
  // B3 — risk-severity model output (drives the EC's suggested outcome, C1).
  session.compliance = {
    riskScore: engine.riskScore,
    severityBand: engine.severityBand,
    suggestedOutcome: engine.suggestedOutcome,
    normSetKey: engine.normSetKey,
    deficiencies: engine.deficiencies,
    generatedAt: new Date(),
  };
  session.status = 'AIAnalysed';
  session.markModified('aiAnalysis');
  session.markModified('aiReport');
  session.markModified('equipmentReview');
  session.markModified('compliance');
  await session.save();
  return session;
}

export default { runAiAnalysis };
