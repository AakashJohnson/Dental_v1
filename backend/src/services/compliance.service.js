// ── Unified compliance engine + risk-severity model (B3 · doc 06 §5–6) ──────
// One engine that turns proforma data + AI-detected counts into a severity-
// classified deficiency list, a risk_score, a severity band, and an engine-
// SUGGESTED EC outcome (advisory — D2). Replaces the two parallel scorers and
// the lone `critical` boolean flagged in the gap analysis (§5.2).
import { computeProformaCompliance, computeEquipmentCompliance } from '../config/proforma-spec.js';
import { resolveNorms, purposeForWorkflow } from './norm.service.js';

// Severity weights for the risk score (doc 06 §5).
const SEVERITY_WEIGHT = { minor: 1, major: 3, gross: 8, integrity: 10 };
const BAND_ORDER = ['none', 'minor', 'major', 'gross', 'integrity'];

// Classify a raw proforma/equipment deficiency into a severity class.
// critical core-viability shortfalls → gross; other shortfalls → major;
// documentation/marginal → minor. Integrity comes from AI anomalies separately.
function classify(def) {
  if (def.severity && SEVERITY_WEIGHT[def.severity]) return def.severity;
  if (def.critical) return 'gross';
  // Boolean/“provided” documentation items are marginal.
  if (def.required === 'Yes' || def.required === 'provided') return 'minor';
  return 'major';
}

export function riskScore(deficiencies = []) {
  return deficiencies.reduce((sum, d) => sum + (SEVERITY_WEIGHT[d.severity] || SEVERITY_WEIGHT.major), 0);
}

export function severityBand(deficiencies = []) {
  let band = 'none';
  for (const d of deficiencies) {
    if (BAND_ORDER.indexOf(d.severity) > BAND_ORDER.indexOf(band)) band = d.severity;
  }
  return band;
}

// Engine → suggested EC outcome (doc 06 §6). Advisory only; the EC decides (C1).
// `isRecognised` shifts gross/integrity to the §16A adverse track.
export function suggestEcOutcome({ band, isRecognised = false, round = 1 } = {}) {
  switch (band) {
    case 'none': return 'No Deficiency';
    case 'minor': return 'Approve on Undertaking';
    case 'major': return round > 1 ? 'Not Granted Till Rectified' : 'Ask Compliance';
    case 'gross': return isRecognised ? 'Stoppage / Withdrawal' : 'Restrained to Lower Seats';
    case 'integrity': return isRecognised ? 'Stoppage / Withdrawal' : 'Not Considered';
    default: return 'Ask Compliance';
  }
}

// Run the full engine for an inspection/application context.
//   proformaData — InspectionProforma.data (section-keyed)
//   aiCounts     — detected counts (incl. mocked detection points)
// Returns: { score, verdict, riskScore, severityBand, suggestedOutcome,
//            deficiencies[], anomalies[], equipment, full }
export async function runComplianceEngine({
  proformaData = {},
  intake = 100,
  aiCounts = {},
  workflowKey = 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG',
  isRecognised = false,
  round = 1,
} = {}) {
  const purpose = purposeForWorkflow(workflowKey);
  const { rules, normSetKey, source } = await resolveNorms({ intake, purpose });

  // Structural proforma compliance (all sections) + equipment/AI reconciliation.
  const proforma = computeProformaCompliance(proformaData, intake);
  const equipment = computeEquipmentCompliance(proformaData, intake, aiCounts);

  // Merge + classify deficiencies from both passes.
  const merged = [...proforma.deficiencies, ...equipment.deficiencies].map((d) => ({
    ...d,
    severity: classify(d),
  }));

  // AI anomalies (declared > detected) are integrity deficiencies (cross-check).
  const anomalies = equipment.anomalies || [];
  for (const a of anomalies) {
    merged.push({
      section: 'Integrity / Anomaly Sentinel',
      label: a.note,
      required: a.claimed,
      available: a.detected,
      clause: 'Integrity',
      severity: 'integrity',
      mock: a.mock === true || undefined,
    });
  }

  const score = equipment.score; // department-equipment score drives the headline verdict
  const rScore = riskScore(merged);
  const band = severityBand(merged);
  const suggestedOutcome = suggestEcOutcome({ band, isRecognised, round });

  // Verdict band consistent with the severity model.
  let verdict = 'Recommended';
  if (band === 'gross' || band === 'integrity') verdict = 'Deficient';
  else if (band === 'major' || band === 'minor') verdict = 'Conditional';

  return {
    normSetKey,
    normSource: source,
    score,
    verdict,
    riskScore: rScore,
    severityBand: band,
    suggestedOutcome,
    deficiencies: merged,
    anomalies,
    equipment,
    proforma,
  };
}

export default { runComplianceEngine, riskScore, severityBand, suggestEcOutcome };
