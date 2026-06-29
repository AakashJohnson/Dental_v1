// ─────────────────────────────────────────────────────────────────────────────
// Performance bank-guarantee rules (doc 03 §2.10 · §4 · §5 matrix). At Letter of
// Intent the applicant must furnish a performance bank guarantee whose amount &
// validity are correct for the workflow. The authoritative figure comes from the
// FeeSchedule master (fee.service.computeFee); this module is the PURE, DB-free
// fallback that encodes the doc's headline amounts and validates a furnished
// guarantee — so the rule is unit-testable and never silently skipped.
// ─────────────────────────────────────────────────────────────────────────────

import { WORKFLOW_TYPES } from '../constants/workflow.js';

// Required guarantee (in ₹ Lakh) for a case, per doc 03 §4 / §5. Returns 0 when
// the workflow carries no guarantee requirement (renewal/recognition/periodic/WF7).
export function requiredBankGuaranteeLakh({ workflowKey, intakeRequested, proposedIntake, currentIntake } = {}) {
  const intake = Number(intakeRequested ?? proposedIntake ?? 0);
  switch (workflowKey) {
    // Establish New College / first PG: 50 → ₹100L, 100 → ₹200L.
    case WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG:
      return intake > 50 ? 200 : 100;
    // Increase of seats: ≤50 increase → ₹50L; 50–100 → ₹1Cr (₹100L).
    case WORKFLOW_TYPES.WORKFLOW_2_INCREASE_BDS_MDS_SEATS: {
      const increase = Number(proposedIntake ?? 0) - Number(currentIntake ?? 0);
      const basis = increase > 0 ? increase : intake;
      return basis > 50 ? 100 : 50;
    }
    // Pre-PG (MDS): PG degree ₹60L (diploma ₹40L — degree assumed by default).
    case WORKFLOW_TYPES.WORKFLOW_5_PRE_PG_INSPECTION:
      return 60;
    // Renewal / Recognition / Periodic / Compliance carry no fresh guarantee.
    default:
      return 0;
  }
}

// Validate a furnished guarantee against the required amount + validity window.
// Pure → returns { ok, errors:[{field,message}] }. `requiredLakh` is supplied by
// the caller (FeeSchedule figure, falling back to requiredBankGuaranteeLakh).
export function validateBankGuarantee({ requiredLakh = 0, furnishedLakh, validTill, now = new Date() } = {}) {
  const errors = [];
  const required = Number(requiredLakh) || 0;
  const furnished = Number(furnishedLakh);

  if (required > 0) {
    if (!furnished || Number.isNaN(furnished)) {
      errors.push({ field: 'bankGuaranteeLakh', message: `A performance bank guarantee of at least ₹${required} Lakh is required for this workflow.` });
    } else if (furnished < required) {
      errors.push({
        field: 'bankGuaranteeLakh',
        message: `The performance bank guarantee must be at least ₹${required} Lakh; only ₹${furnished} Lakh was furnished.`,
      });
    }
  }

  if (validTill != null) {
    const till = new Date(validTill);
    if (Number.isNaN(till.getTime())) {
      errors.push({ field: 'bankGuaranteeValidTill', message: 'The bank-guarantee validity date is not a valid date.' });
    } else if (till <= new Date(now)) {
      errors.push({ field: 'bankGuaranteeValidTill', message: 'The bank-guarantee validity date must be in the future.' });
    }
  }

  return { ok: errors.length === 0, errors, requiredLakh: required };
}

export default { requiredBankGuaranteeLakh, validateBankGuarantee };
