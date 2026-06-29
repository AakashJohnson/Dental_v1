import AIFinding from '../models/AIFinding.js';

// ─────────────────────────────────────────────────────────────────────────────
// AI findings assembly (doc 03 §2.5 → §2.6). The AI Inspection stage produces one
// finding per required section/item; each MUST be dispositioned by the Observer
// (accept / flag / override) before AI + Observer → Assessor Review. This service
// is the single place that turns inspection output into AIFinding documents, used
// by both the session analyze path and the explicit /ai-inspection ingest API.
// ─────────────────────────────────────────────────────────────────────────────

const SEVERITIES = ['minor', 'major', 'gross', 'integrity'];

// Build per-item findings from a scored/analysed inspection session.
export async function buildFindingsFromSession(application, session) {
  await AIFinding.deleteMany({ applicationId: application._id, sessionId: session._id });
  const findings = [];
  const checklist = Array.isArray(session.checklistResult) ? session.checklistResult : [];
  for (const c of checklist) {
    const confidence = typeof c.confidence === 'number' ? c.confidence : 0.85;
    findings.push({
      applicationId: application._id,
      sessionId: session._id,
      section: c.section || 'Inspection',
      item: c.label || c.key,
      aiVerdict: c.ok ? 'Compliant' : `Deficient (${c.got ?? 0}/${c.required ?? '?'})`,
      confidence,
      lowConfidence: confidence < 0.6,
      riskImpact: c.ok ? 'none' : c.critical ? 'gross' : 'major',
    });
  }
  // Compliance-engine deficiencies as integrity-aware findings.
  for (const d of session.compliance?.deficiencies || []) {
    findings.push({
      applicationId: application._id,
      sessionId: session._id,
      section: d.clause || 'Compliance',
      item: d.label,
      aiVerdict: 'Deficient',
      confidence: 0.8,
      riskImpact: SEVERITIES.includes(d.severity) ? d.severity : 'major',
      integrityFlag: d.severity === 'integrity',
      quarantined: d.severity === 'integrity',
    });
  }
  if (!findings.length) {
    findings.push({
      applicationId: application._id,
      sessionId: session._id,
      section: 'Inspection',
      item: 'Overall assessment',
      aiVerdict: session.verdict || 'Reviewed',
      confidence: 0.9,
      riskImpact: 'minor',
    });
  }
  await AIFinding.insertMany(findings);
  return findings.length;
}

// Normalise one externally-supplied finding into an AIFinding document. Pure
// (no DB) so the rules — low-confidence (<0.6) needs human determination, and
// integrity findings are quarantined for recapture — are unit-testable.
export function normalizeFinding(application, f, sessionId) {
  const confidence = typeof f.confidence === 'number' ? f.confidence : 0.85;
  const riskImpact = SEVERITIES.includes(f.riskImpact) ? f.riskImpact : 'minor';
  const integrityFlag = !!f.integrityFlag || riskImpact === 'integrity';
  return {
    applicationId: application._id,
    sessionId: sessionId || f.sessionId,
    section: f.section || 'Inspection',
    item: f.item || 'Finding',
    aiVerdict: f.aiVerdict || 'Reviewed',
    confidence,
    lowConfidence: f.lowConfidence != null ? !!f.lowConfidence : confidence < 0.6,
    evidenceRefs: Array.isArray(f.evidenceRefs) ? f.evidenceRefs : [],
    riskImpact,
    integrityFlag,
    quarantined: integrityFlag,
    status: 'PENDING_OBSERVER_REVIEW',
  };
}

// Ingest explicitly-supplied findings (e.g. posted from the detection service).
// Each is normalised and stored PENDING_OBSERVER_REVIEW for the Observer.
export async function ingestFindings(application, findingsInput, { sessionId } = {}) {
  const rows = (Array.isArray(findingsInput) ? findingsInput : []).filter((f) => f && (f.item || f.section));
  if (!rows.length) return 0;
  await AIFinding.deleteMany({ applicationId: application._id, ...(sessionId ? { sessionId } : {}) });
  const docs = rows.map((f) => normalizeFinding(application, f, sessionId));
  await AIFinding.insertMany(docs);
  return docs.length;
}
