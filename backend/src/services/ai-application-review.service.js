// ──────────────────────────────────────────────────────────────────────────
// AI Application Review service (Task 3).
//
// Runs an automated pre-screen of a submitted application BEFORE a virtual
// observer can be assigned. It checks, defensively:
//   · mandatory documents uploaded & not rejected
//   · 50 / 100-seat statutory requirements (via the proforma compliance engine)
//   · medical-college attachment proof + hospital geo-distance status
//   · faculty / staff document presence
//   · overall proforma completeness
//
// Produces { status: Pending|Passed|Deficient, score, findings[] } which is
// cached on Application.aiReview. This is heuristic/explainable scoring, not an
// external LLM call — so it is fast, deterministic and never blocks on network.
// ──────────────────────────────────────────────────────────────────────────
import Document from '../models/Document.js';
import DocumentType from '../models/DocumentType.js';
import InspectionProforma from '../models/InspectionProforma.js';
import { computeProformaCompliance } from '../config/proforma-spec.js';
import { computeGeoCompliance } from './geo-compliance.service.js';

const sev = (critical) => (critical ? 'critical' : 'major');

function finding(key, label, ok, detail, critical = false) {
  return { key, label, ok, severity: ok ? 'ok' : sev(critical), detail };
}

/**
 * @param application a hydrated/lean Application document
 * @returns { status, score, findings, model, reviewedAt }
 */
export async function runApplicationAiReview(application) {
  const findings = [];
  const intake = application.proposedIntake || application.intakeRequested || 100;

  // ── 1. Mandatory documents ────────────────────────────────────────────────
  const [mandatoryTypes, documents] = await Promise.all([
    DocumentType.find({ isMandatory: true })
      .select('_id name requiredForWorkflows requiredForIntake isMandatory')
      .lean(),
    Document.find({ applicationId: application._id }).select('documentTypeId status virusScanStatus familyId').lean(),
  ]);

  const acceptableTypeIds = new Set(
    documents
      .filter((d) => !['Rejected', 'ReuploadRequired'].includes(d.status) && d.virusScanStatus !== 'Infected')
      .map((d) => String(d.documentTypeId))
  );
  const requiredTypes = mandatoryTypes.filter((t) => {
    if (t.requiredForWorkflows?.length && !t.requiredForWorkflows.includes(application.workflowKey)) return false;
    if (t.requiredForIntake?.length && !t.requiredForIntake.includes(intake)) return false;
    return true;
  });
  const missingDocs = requiredTypes.filter((t) => !acceptableTypeIds.has(String(t._id)));
  findings.push(
    finding(
      'documents',
      'Mandatory documents uploaded',
      missingDocs.length === 0,
      missingDocs.length
        ? `${missingDocs.length} mandatory document(s) missing: ${missingDocs.map((d) => d.name).slice(0, 5).join(', ')}`
        : `${requiredTypes.length} mandatory document(s) present.`,
      true
    )
  );

  // Faculty / staff document presence (family-name heuristic, defensive).
  const hasFacultyDoc = documents.some((d) => {
    const fam = String(d.familyId || '');
    return /faculty|staff/i.test(fam);
  });
  const facultyTypeMissing = requiredTypes.some((t) => /faculty|staff/i.test(t.name) && !acceptableTypeIds.has(String(t._id)));
  findings.push(
    finding(
      'faculty',
      'Faculty / staff records present',
      hasFacultyDoc || !facultyTypeMissing,
      hasFacultyDoc ? 'Faculty/staff documentation found.' : 'No dedicated faculty/staff document detected — confirm Annexure-III roster.',
      false
    )
  );

  // ── 2. Proforma completeness + 50/100 seat requirements ────────────────────
  const proforma = await InspectionProforma.findOne({ applicationId: application._id }).lean();
  let proformaScore = null;
  if (proforma) {
    const compliance = proforma.compliance && proforma.compliance.score != null
      ? proforma.compliance
      : computeProformaCompliance(proforma.data || {}, proforma.intake || intake);
    proformaScore = compliance.score;
    findings.push(
      finding(
        'proforma',
        `Statutory proforma (${proforma.intake || intake} seats) completeness`,
        compliance.score >= 80 && !compliance.criticalMissing,
        `Proforma compliance ${compliance.score}%${compliance.criticalMissing ? ' — critical requirement(s) unmet' : ''}.`,
        true
      )
    );
    findings.push(
      finding(
        'proforma-submitted',
        'Proforma submitted for scrutiny',
        proforma.status !== 'Draft',
        proforma.status === 'Draft' ? 'Proforma is still in Draft — submit it for scrutiny.' : `Proforma status: ${proforma.status}.`,
        false
      )
    );
  } else {
    findings.push(
      finding('proforma', `Statutory proforma (${intake} seats)`, false, 'No statutory inspection proforma started for this application.', true)
    );
  }

  // ── 3. Medical-college attachment + geo-distance ───────────────────────────
  const att = application.medicalAttachment;
  if (att && (att.medical?.name || att.roadDistanceKm != null || att.medical?.lat != null)) {
    const geo = await computeGeoCompliance(att);
    const ok = geo.compliance.status === 'Passed' || geo.compliance.status === 'Relaxed';
    findings.push(
      finding(
        'medical-attachment',
        'Medical college / hospital attachment proof',
        !!(att.medical?.name && att.mouSigned),
        att.medical?.name
          ? `Attached to ${att.medical.name}${att.mouSigned ? ' (MOU signed)' : ' — MOU not confirmed'}.`
          : 'No medical-college attachment recorded.',
        true
      )
    );
    findings.push(
      finding(
        'geo-distance',
        'Hospital road-distance compliance (Reg 6(2)(h))',
        ok,
        `${geo.roadDistanceKm != null ? `${geo.roadDistanceKm} km — ` : ''}${geo.compliance.reason}`,
        true
      )
    );
  } else {
    findings.push(
      finding('medical-attachment', 'Medical college / hospital attachment proof', false, 'Medical attachment & distance not provided — add it before observer assignment.', true)
    );
  }

  // ── Score & verdict ────────────────────────────────────────────────────────
  // Weighted: critical findings count double. Blend in proforma score when known.
  let weight = 0;
  let got = 0;
  for (const f of findings) {
    const w = f.severity === 'critical' ? 2 : 1;
    weight += w;
    if (f.ok) got += w;
  }
  const checklistScore = weight ? Math.round((got / weight) * 100) : 0;
  const score = proformaScore != null ? Math.round(checklistScore * 0.6 + proformaScore * 0.4) : checklistScore;

  const criticalFail = findings.some((f) => !f.ok && f.severity === 'critical');
  const status = !criticalFail && score >= 75 ? 'Passed' : 'Deficient';

  return {
    status,
    score,
    findings,
    model: 'rule-based-prescreen-v1',
    reviewedAt: new Date(),
  };
}

export default { runApplicationAiReview };
