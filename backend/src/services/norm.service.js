// ── Norm resolver (B2) ───────────────────────────────────────────────────────
// Resolves the authoritative statutory norms for a case from the versioned
// NormSet master, keyed by (course, intake, purpose) and effective-dated. This
// is the SINGLE source of "required" values — the compliance engine, equipment
// scoring and the AI report all read from here, ending the flat-min vs
// intake-scaled split flagged in the gap analysis (A3 · §4.3 · §5.2).
import NormSet from '../models/NormSet.js';
import { DCI_MINIMUMS } from '../config/proforma-spec.js';

// Hard fallback used when no NormSet is seeded yet (keeps the service total).
// Mirrors DCI_MINIMUMS but intake-scaled, so dental_chair is 100/200 not a flat 10.
export function fallbackNorms(intake = 100, purpose = 'Starting') {
  const i = Number(intake) >= 100 ? 100 : 50;
  const chairsFull = DCI_MINIMUMS.dentalChairs[i];
  // "Starting" only needs the Reg 6(2)(i) minimum (10) to begin; recognition/
  // periodic need the full department-wise chair complement (100/200).
  const dentalChair = purpose === 'Starting' ? DCI_MINIMUMS.dentalChairsEstablishment : chairsFull;
  return {
    dental_chair: { key: 'dental_chair', type: 'count', requiredValue: dentalChair, severity: 'gross', detectKey: 'dental_chair' },
    hospital_bed: { key: 'hospital_bed', type: 'count', requiredValue: DCI_MINIMUMS.hospitalBeds, severity: 'gross', detectKey: 'hospital_bed' },
    faculty: { key: 'faculty', type: 'count', requiredValue: 1, severity: 'major', detectKey: 'faculty' },
    new_patients_day: { key: 'new_patients_day', type: 'count', requiredValue: DCI_MINIMUMS.clinicalMaterialPerDay[i], severity: 'gross', detectKey: 'opd_census' },
  };
}

// Map a workflow key → proforma purpose.
import { WORKFLOW_TYPES, canonicalWorkflowKey } from '../constants/workflow.js';
const PURPOSE_BY_WORKFLOW = {
  [WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG]: 'Starting',
  [WORKFLOW_TYPES.WORKFLOW_2_INCREASE_BDS_MDS_SEATS]: 'Increase',
  [WORKFLOW_TYPES.WORKFLOW_3_RENEWAL_BDS_MDS]: 'Renewal',
  [WORKFLOW_TYPES.WORKFLOW_4_RECOGNITION_BDS_MDS]: 'Recognition',
  [WORKFLOW_TYPES.WORKFLOW_5_PRE_PG_INSPECTION]: 'Starting',
  [WORKFLOW_TYPES.WORKFLOW_6_PERIODIC_INSPECTION]: 'Periodic',
  [WORKFLOW_TYPES.WORKFLOW_7_COMPLIANCE_VERIFICATION]: 'Recognition',
};
export const purposeForWorkflow = (workflowKey) => PURPOSE_BY_WORKFLOW[canonicalWorkflowKey(workflowKey)] || 'Starting';

// Resolve the effective NormSet and return a { key → rule } map. Falls back to
// fallbackNorms() when no matching active NormSet exists.
export async function resolveNorms({ course = 'BDS', intake = 100, purpose = 'Starting', at = new Date() } = {}) {
  const i = Number(intake) >= 100 ? 100 : 50;
  const set = await NormSet.findOne({
    course,
    intake: i,
    purpose,
    isActive: true,
    effectiveFrom: { $lte: at },
    $or: [{ effectiveTo: null }, { effectiveTo: { $gte: at } }],
  }).lean();

  const map = fallbackNorms(i, purpose);
  if (set?.rules?.length) {
    for (const r of set.rules) map[r.key] = r;
  }
  return { normSetKey: set?.key || `fallback-${course}-${i}-${purpose}`, source: set ? 'NormSet' : 'fallback', rules: map };
}

// Convenience: the intake-scaled minimum count for a given detection requirement
// key, used by equipment scoring (A3). Returns undefined if the norm isn't a count.
export function minForKey(rules, key) {
  const r = rules[key];
  if (!r) return undefined;
  if (r.type === 'count' || r.type === 'numeric') return Number(r.requiredValue);
  return undefined;
}

export default { resolveNorms, fallbackNorms, minForKey, purposeForWorkflow };
