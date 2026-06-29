import { describe, it, expect } from 'vitest';
import { assertWorkflowEligibility, isRegisteredCollege } from '../src/services/workflow-eligibility.service.js';
import { WORKFLOW_TYPES } from '../src/constants/workflow.js';

const registered = { name: 'Existing College', status: 'Recognised' };
const permitted = { name: 'Permitted College', status: 'Permitted' };
const newish = { name: 'Brand New', status: 'Under Inspection' };

describe('workflow eligibility', () => {
  it('WF1 is allowed for a new / unregistered applicant', () => {
    expect(() => assertWorkflowEligibility({ workflowKey: WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG, college: null })).not.toThrow();
    expect(() => assertWorkflowEligibility({ workflowKey: WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG, college: newish })).not.toThrow();
  });

  it('WF1 is blocked for an already-registered college', () => {
    expect(() => assertWorkflowEligibility({ workflowKey: WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG, college: registered })).toThrow();
  });

  it('WF2–6 require a registered / approved college', () => {
    for (const wf of [
      WORKFLOW_TYPES.WORKFLOW_2_INCREASE_BDS_MDS_SEATS,
      WORKFLOW_TYPES.WORKFLOW_3_RENEWAL_BDS_MDS,
      WORKFLOW_TYPES.WORKFLOW_5_PRE_PG_INSPECTION,
    ]) {
      expect(() => assertWorkflowEligibility({ workflowKey: wf, college: registered })).not.toThrow();
      expect(() => assertWorkflowEligibility({ workflowKey: wf, college: null })).toThrow();
    }
  });

  it('WF6 periodic requires Recognised specifically', () => {
    expect(() => assertWorkflowEligibility({ workflowKey: WORKFLOW_TYPES.WORKFLOW_6_PERIODIC_INSPECTION, college: registered })).not.toThrow();
    expect(() => assertWorkflowEligibility({ workflowKey: WORKFLOW_TYPES.WORKFLOW_6_PERIODIC_INSPECTION, college: permitted })).toThrow();
  });

  it('WF7 cannot be created manually (system-only)', () => {
    expect(() => assertWorkflowEligibility({ workflowKey: WORKFLOW_TYPES.WORKFLOW_7_COMPLIANCE_VERIFICATION, college: registered, isSystem: false })).toThrow();
    expect(() => assertWorkflowEligibility({ workflowKey: WORKFLOW_TYPES.WORKFLOW_7_COMPLIANCE_VERIFICATION, college: registered, isSystem: true })).not.toThrow();
  });

  it('isRegisteredCollege reflects Recognised/Permitted only', () => {
    expect(isRegisteredCollege(registered)).toBe(true);
    expect(isRegisteredCollege(permitted)).toBe(true);
    expect(isRegisteredCollege(newish)).toBe(false);
    expect(isRegisteredCollege(null)).toBe(false);
  });
});
