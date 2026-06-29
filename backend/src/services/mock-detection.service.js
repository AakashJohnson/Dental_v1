// ── Mock DantaDrishti detection points (C4 · POC) ───────────────────────────
// The ONLY mocked layer. These deterministic stubs stand in for the real
// computer-vision / biometric / video analysis the spec describes (doc 06 §4),
// sitting BEHIND the detection-service boundary (consumed by ai-analysis.service)
// so a real engine can replace them without changing any caller.
//
// Guarantees for the demo:
//  • deterministic per (college, scenario) — same input ⇒ same output;
//  • scenario-configurable — 'clean' passes, 'deficient' fails, so the demo can
//    show both a clean college and one that drives the WF7 deficiency loop;
//  • EVERY output carries `mock: true` (+ a confidence) so it can never be
//    mistaken for a real detection. The UI renders a "Simulated" badge from it.
import crypto from 'crypto';
import { resolveNorms } from './norm.service.js';

// Deterministic 0..1 pseudo-random from a seed string (stable across runs).
function seeded(seedStr) {
  const h = crypto.createHash('sha256').update(String(seedStr)).digest();
  return h.readUInt32BE(0) / 0xffffffff;
}

const tag = (obj, confidence) => ({ ...obj, mock: true, simulated: true, confidence });

// Low-confidence threshold (τ): below this, a finding is routed to a human
// (FR-AI-11) instead of auto-deciding.
export const CONFIDENCE_THRESHOLD = 0.6;

// Build the full mocked evidence set for one inspection.
//   scenario: 'clean' | 'deficient'  (from College.detectionScenario)
export async function mockDetect({ collegeId, scenario = 'clean', intake = 100, purpose = 'Starting', ghostFacultyNames = [] } = {}) {
  const { rules } = await resolveNorms({ intake, purpose });
  const required = (key, fallback) => Number(rules[key]?.requiredValue ?? fallback);
  const deficient = scenario === 'deficient';
  const r = (salt) => seeded(`${collegeId}:${scenario}:${salt}`);

  // Required figures for this case.
  const reqChairs = required('dental_chair', intake >= 100 ? 200 : 100);
  const reqBeds = required('hospital_bed', 100);
  const reqPatients = required('new_patients_day', intake >= 100 ? 150 : 100);

  // FR-AI-2 chairs / FR-AI-? beds — detected counts (clean ≥ required, deficient short).
  const dentalChairs = deficient ? Math.round(reqChairs * (0.45 + r('chairs') * 0.2)) : reqChairs + Math.round(r('chairs') * 6);
  const hospitalBeds = deficient ? Math.round(reqBeds * (0.5 + r('beds') * 0.2)) : reqBeds + Math.round(r('beds') * 10);

  // FR-AI-5 — OPD census at open & close, with a registration-vs-department mismatch.
  const registered = deficient ? Math.round(reqPatients * 0.7) : reqPatients + Math.round(r('opd') * 30);
  const departmentSeen = deficient ? Math.round(registered * 0.6) : Math.round(registered * 0.97);
  const opdCensus = tag({
    requirementKey: 'opd_census',
    required: reqPatients,
    registered,
    departmentSeen,
    mismatch: registered - departmentSeen,
    mismatchFlag: registered - departmentSeen > registered * 0.15,
  }, 0.82);

  // FR-AI-6 — faculty face/biometric attendance across BOTH inspection days.
  const facultyRequired = intake >= 100 ? 70 : 40;
  const presentDay1 = deficient ? Math.round(facultyRequired * (0.55 + r('fac1') * 0.15)) : facultyRequired - Math.round(r('fac1') * 2);
  const presentDay2 = deficient ? Math.round(facultyRequired * (0.5 + r('fac2') * 0.15)) : facultyRequired - Math.round(r('fac2') * 3);
  const absentBothDays = deficient ? Math.round(facultyRequired * 0.2) : 0;
  const facultyAttendance = tag({
    requirementKey: 'faculty',
    required: facultyRequired,
    presentDay1,
    presentDay2,
    presentBothDays: Math.min(presentDay1, presentDay2) - absentBothDays,
    absentBothDays,
  }, 0.88);

  // FR-AI-3 — room/area estimation (lower confidence → may need human review).
  const areaConfidence = 0.55; // intentionally below τ — judgemental
  const reqLectureHalls = 6400;
  const lectureHallsSqft = deficient ? Math.round(reqLectureHalls * 0.5) : reqLectureHalls + Math.round(r('area') * 400);
  const areaEstimation = tag({
    requirementKey: 'lecture_halls_area',
    requiredSqft: reqLectureHalls,
    estimatedSqft: lectureHallsSqft,
    needsHumanReview: areaConfidence < CONFIDENCE_THRESHOLD, // FR-AI-11
  }, areaConfidence);

  // FR-AI-8 — mandatory infra presence (CCTV / biometric / STP / fire).
  const present = (salt) => (deficient ? r(salt) > 0.6 : true);
  const infra = tag({
    cctv: present('cctv'),
    biometric: present('bio'),
    stpIncinerator: present('stp'),
    fireSafety: present('fire'),
  }, 0.9);

  // Ghost-faculty cross-college (C8) — names also appointed at another college.
  const ghostFaculty = tag({
    requirementKey: 'faculty_unique',
    duplicates: ghostFacultyNames.map((n) => ({ name: n.name, alsoAt: n.alsoAt })),
    flagged: ghostFacultyNames.length > 0,
  }, 0.78);

  // Exceptions routed to mandatory human determination (FR-AI-11).
  const exceptions = [];
  if (areaEstimation.needsHumanReview) {
    exceptions.push({ requirementKey: 'lecture_halls_area', reason: 'low-confidence area estimate', confidence: areaConfidence, mock: true });
  }

  return {
    mock: true,
    scenario,
    // Detection counts consumed by the compliance engine (merge into aiCounts).
    counts: { dental_chair: dentalChairs, hospital_bed: hospitalBeds, faculty: facultyAttendance.presentBothDays, opd_census: registered },
    findings: { opdCensus, facultyAttendance, areaEstimation, infra, ghostFaculty },
    exceptions,
  };
}

export default { mockDetect, CONFIDENCE_THRESHOLD };
