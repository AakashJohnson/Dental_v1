import { describe, it, expect } from 'vitest';
import { requiredBankGuaranteeLakh, validateBankGuarantee } from '../src/services/bankGuarantee.service.js';
import { WORKFLOW_TYPES } from '../src/constants/workflow.js';

describe('required bank guarantee (doc 03 §4)', () => {
  it('WF1 New College: 50 seats → ₹100L, 100 seats → ₹200L', () => {
    expect(requiredBankGuaranteeLakh({ workflowKey: WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG, intakeRequested: 50 })).toBe(100);
    expect(requiredBankGuaranteeLakh({ workflowKey: WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG, intakeRequested: 100 })).toBe(200);
  });

  it('WF2 Increase: ≤50 increase → ₹50L, >50 → ₹100L', () => {
    expect(requiredBankGuaranteeLakh({ workflowKey: WORKFLOW_TYPES.WORKFLOW_2_INCREASE_BDS_MDS_SEATS, currentIntake: 50, proposedIntake: 100 })).toBe(50);
    expect(requiredBankGuaranteeLakh({ workflowKey: WORKFLOW_TYPES.WORKFLOW_2_INCREASE_BDS_MDS_SEATS, currentIntake: 50, proposedIntake: 150 })).toBe(100);
  });

  it('WF5 Pre-PG → ₹60L; renewal/recognition/periodic → 0', () => {
    expect(requiredBankGuaranteeLakh({ workflowKey: WORKFLOW_TYPES.WORKFLOW_5_PRE_PG_INSPECTION })).toBe(60);
    expect(requiredBankGuaranteeLakh({ workflowKey: WORKFLOW_TYPES.WORKFLOW_3_RENEWAL_BDS_MDS })).toBe(0);
    expect(requiredBankGuaranteeLakh({ workflowKey: WORKFLOW_TYPES.WORKFLOW_6_PERIODIC_INSPECTION })).toBe(0);
  });
});

describe('bank guarantee validation (doc 03 §2.10)', () => {
  const future = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);
  const past = new Date(Date.now() - 24 * 60 * 60 * 1000);

  it('accepts a sufficient guarantee with a future validity', () => {
    expect(validateBankGuarantee({ requiredLakh: 100, furnishedLakh: 100, validTill: future }).ok).toBe(true);
    expect(validateBankGuarantee({ requiredLakh: 100, furnishedLakh: 150 }).ok).toBe(true);
  });

  it('rejects a shortfall', () => {
    const r = validateBankGuarantee({ requiredLakh: 200, furnishedLakh: 100, validTill: future });
    expect(r.ok).toBe(false);
    expect(r.errors[0].field).toBe('bankGuaranteeLakh');
  });

  it('rejects an expired / past validity date', () => {
    const r = validateBankGuarantee({ requiredLakh: 100, furnishedLakh: 100, validTill: past });
    expect(r.ok).toBe(false);
    expect(r.errors.some((e) => e.field === 'bankGuaranteeValidTill')).toBe(true);
  });

  it('skips the amount check when no guarantee is required (e.g. renewal)', () => {
    expect(validateBankGuarantee({ requiredLakh: 0, furnishedLakh: 0 }).ok).toBe(true);
  });
});
