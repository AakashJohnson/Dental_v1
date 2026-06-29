import { describe, it, expect } from 'vitest';
import { computeGuidance } from '../src/services/guidance.service.js';
import { STATUS, EC_DECISIONS, EC_DECISION_ACTION } from '../src/constants/workflow.js';

describe('dashboard workflow guidance', () => {
  it('returns the correct next action per role and state', () => {
    const app = { _id: 'a1', applicationNo: 'APP-1', workflowKey: 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG', status: STATUS.AI_OBSERVER, deficiencies: [] };
    const observerGuide = computeGuidance('observer', app);
    expect(observerGuide.nextAction).toMatch(/verify each AI finding/i);
    expect(observerGuide.currentState).toBe(STATUS.AI_OBSERVER);
    expect(observerGuide.pendingUsers).toContain('observer');

    const assessorGuide = computeGuidance('assessor', app);
    expect(assessorGuide.nextAction).toMatch(/awaiting observer/i);
  });

  it('EC state guides the committee to decide', () => {
    const app = { _id: 'a1', status: STATUS.EC_REVIEW, deficiencies: [], workflowKey: 'X' };
    expect(computeGuidance('committee', app).nextAction).toMatch(/record a decision/i);
  });

  it('progress steps mark current and completed states', () => {
    const app = { _id: 'a1', status: STATUS.EC_REVIEW, deficiencies: [], workflowKey: 'X' };
    const g = computeGuidance('committee', app);
    const current = g.progressSteps.find((s) => s.current);
    expect(current.state).toBe(STATUS.EC_REVIEW);
    expect(g.progressSteps.find((s) => s.state === STATUS.DRAFT).done).toBe(true);
  });
});

describe('EC decision vocabulary mapping', () => {
  it('maps approve-class decisions to Government Decision', () => {
    expect(EC_DECISION_ACTION[EC_DECISIONS.APPROVE].next).toBe(STATUS.GOVERNMENT_DECISION);
    expect(EC_DECISION_ACTION[EC_DECISIONS.APPROVE_ON_UNDERTAKING].next).toBe(STATUS.GOVERNMENT_DECISION);
    expect(EC_DECISION_ACTION[EC_DECISIONS.PARTIAL_APPROVAL_OR_RESTRAIN_CAPACITY].next).toBe(STATUS.GOVERNMENT_DECISION);
    expect(EC_DECISION_ACTION[EC_DECISIONS.REFUSE].next).toBe(STATUS.GOVERNMENT_DECISION);
    expect(EC_DECISION_ACTION[EC_DECISIONS.WITHDRAW_OR_STOP_ADMISSION].next).toBe(STATUS.GOVERNMENT_DECISION);
  });

  it('maps compliance-class decisions to the Deficiency loop', () => {
    expect(EC_DECISION_ACTION[EC_DECISIONS.ASK_COMPLIANCE].next).toBe(STATUS.DEFICIENCY);
    expect(EC_DECISION_ACTION[EC_DECISIONS.ASK_COMPLIANCE].spawnsComplianceWorkflow).toBe(true);
    expect(EC_DECISION_ACTION[EC_DECISIONS.NOT_GRANTED_TILL_DEFICIENCIES_RECTIFIED].next).toBe(STATUS.DEFICIENCY);
  });

  it('on-undertaking requires an undertaking; adverse requires a hearing', () => {
    expect(EC_DECISION_ACTION[EC_DECISIONS.APPROVE_ON_UNDERTAKING].requiresUndertaking).toBe(true);
    expect(EC_DECISION_ACTION[EC_DECISIONS.WITHDRAW_OR_STOP_ADMISSION].requiresHearing).toBe(true);
  });
});
