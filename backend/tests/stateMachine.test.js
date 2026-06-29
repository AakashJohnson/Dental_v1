import { describe, it, expect } from 'vitest';
import { assertTransition, applyTransition } from '../src/services/application-workflow.service.js';
import { STATUS, STATUS_TRANSITIONS } from '../src/constants/workflow.js';

describe('canonical state machine', () => {
  it('allows every canonical transition in the graph', () => {
    for (const [from, tos] of Object.entries(STATUS_TRANSITIONS)) {
      for (const to of tos) {
        expect(() => assertTransition(from, to)).not.toThrow();
      }
    }
  });

  it('blocks non-canonical shortcut transitions', () => {
    expect(() => assertTransition(STATUS.INSPECTION_SCHEDULED, STATUS.EC_REVIEW)).toThrow();
    expect(() => assertTransition(STATUS.AI_INSPECTION, STATUS.ASSESSOR_REVIEW)).toThrow();
    expect(() => assertTransition(STATUS.EC_REVIEW, STATUS.APPROVED)).toThrow();
    expect(() => assertTransition(STATUS.UNDER_SCRUTINY, STATUS.AI_INSPECTION)).toThrow();
    expect(() => assertTransition(STATUS.SUBMITTED, STATUS.INSPECTION_SCHEDULED)).toThrow();
  });

  it('mandatory chain: AI Inspection cannot skip the observer stage', () => {
    expect(STATUS_TRANSITIONS[STATUS.AI_INSPECTION]).toEqual([STATUS.AI_OBSERVER]);
    expect(STATUS_TRANSITIONS[STATUS.AI_OBSERVER]).toEqual([STATUS.ASSESSOR_REVIEW]);
  });

  it('terminal states have no outgoing transitions', () => {
    for (const t of [STATUS.APPROVED, STATUS.REJECTED, STATUS.WITHDRAWN, STATUS.STOPPED]) {
      expect(STATUS_TRANSITIONS[t]).toEqual([]);
    }
  });

  it('applyTransition records state history and sets status', () => {
    const app = { status: STATUS.DRAFT, stateHistory: [] };
    applyTransition(app, STATUS.SUBMITTED, { actorRole: 'applicant', actorId: 'u1', reason: 'submit' });
    expect(app.status).toBe(STATUS.SUBMITTED);
    expect(app.stateHistory).toHaveLength(1);
    expect(app.stateHistory[0]).toMatchObject({ from: STATUS.DRAFT, to: STATUS.SUBMITTED, role: 'applicant' });
  });

  it('applyTransition throws on an invalid move and leaves status unchanged', () => {
    const app = { status: STATUS.DRAFT, stateHistory: [] };
    expect(() => applyTransition(app, STATUS.EC_REVIEW, {})).toThrow();
    expect(app.status).toBe(STATUS.DRAFT);
  });

  it('Deficiency re-enters Inspection Scheduled (WF7 re-verification)', () => {
    expect(STATUS_TRANSITIONS[STATUS.DEFICIENCY]).toEqual([STATUS.INSPECTION_SCHEDULED]);
  });
});
