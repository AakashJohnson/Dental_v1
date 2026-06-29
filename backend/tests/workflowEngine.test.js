import { describe, it, expect } from 'vitest';
import {
  applyTransition,
  applyAuthorizedReopen,
  actorMayTransition,
  assertActorMayTransition,
  buildTransitionAudit,
  transition,
} from '../src/services/application-workflow.service.js';
import { TRANSITION_PLAN } from '../src/services/notification.service.js';
import { STATUS, STATUS_TRANSITIONS } from '../src/constants/workflow.js';

function freshApp(status) {
  return { _id: 'a1', applicationNo: 'APP-1', workflowKey: 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG', status, stateHistory: [], deficiencies: [] };
}

describe('engine role-permission map (doc 03 §6 responsible role)', () => {
  it('only the responsible role may drive each edge', () => {
    // Observer owns AI+Observer → Assessor Review; an assessor may not.
    expect(actorMayTransition('observer', STATUS.AI_OBSERVER, STATUS.ASSESSOR_REVIEW)).toBe(true);
    expect(actorMayTransition('assessor', STATUS.AI_OBSERVER, STATUS.ASSESSOR_REVIEW)).toBe(false);
    // Assessors own Assessor Review → EC Review; the committee may not drive it.
    expect(actorMayTransition('assessor', STATUS.ASSESSOR_REVIEW, STATUS.EC_REVIEW)).toBe(true);
    expect(actorMayTransition('committee', STATUS.ASSESSOR_REVIEW, STATUS.EC_REVIEW)).toBe(false);
    // The committee owns EC decisions; an assessor may not.
    expect(actorMayTransition('committee', STATUS.EC_REVIEW, STATUS.GOVERNMENT_DECISION)).toBe(true);
    expect(actorMayTransition('assessor', STATUS.EC_REVIEW, STATUS.GOVERNMENT_DECISION)).toBe(false);
    // Only government drives the LOI/LOP/approve tail.
    expect(actorMayTransition('govt', STATUS.LETTER_OF_PERMISSION, STATUS.APPROVED)).toBe(true);
    expect(actorMayTransition('applicant', STATUS.LETTER_OF_PERMISSION, STATUS.APPROVED)).toBe(false);
  });

  it('super-users (admin/dci/system) may drive any edge', () => {
    for (const role of ['admin', 'dci', 'system']) {
      expect(actorMayTransition(role, STATUS.AI_OBSERVER, STATUS.ASSESSOR_REVIEW)).toBe(true);
      expect(actorMayTransition(role, STATUS.EC_REVIEW, STATUS.GOVERNMENT_DECISION)).toBe(true);
    }
  });

  it('assertActorMayTransition throws for a wrong role', () => {
    expect(() => assertActorMayTransition('observer', STATUS.ASSESSOR_REVIEW, STATUS.EC_REVIEW)).toThrow();
    expect(() => assertActorMayTransition('assessor', STATUS.ASSESSOR_REVIEW, STATUS.EC_REVIEW)).not.toThrow();
  });
});

describe('applyTransition with role enforcement', () => {
  it('blocks a transition driven by a role that does not own the edge', () => {
    const app = freshApp(STATUS.AI_OBSERVER);
    expect(() => applyTransition(app, STATUS.ASSESSOR_REVIEW, { actorRole: 'assessor', enforceRole: true })).toThrow();
    expect(app.status).toBe(STATUS.AI_OBSERVER); // unchanged
  });

  it('allows the responsible role and records history', () => {
    const app = freshApp(STATUS.AI_OBSERVER);
    applyTransition(app, STATUS.ASSESSOR_REVIEW, { actorRole: 'observer', actorId: 'o1', enforceRole: true });
    expect(app.status).toBe(STATUS.ASSESSOR_REVIEW);
    expect(app.stateHistory).toHaveLength(1);
  });
});

describe('transition() unified entry', () => {
  it('validates the edge + role, applies, and returns updated guidance', async () => {
    const app = freshApp(STATUS.EC_REVIEW);
    const { application, guidance } = await transition({ application: app, actorRole: 'committee', toStatus: STATUS.GOVERNMENT_DECISION, reason: 'EC recommend' });
    expect(application.status).toBe(STATUS.GOVERNMENT_DECISION);
    expect(guidance.currentState).toBe(STATUS.GOVERNMENT_DECISION);
  });

  it('rejects a transition by the wrong role', async () => {
    const app = freshApp(STATUS.EC_REVIEW);
    await expect(transition({ application: app, actorRole: 'assessor', toStatus: STATUS.GOVERNMENT_DECISION })).rejects.toThrow();
  });
});

describe('buildTransitionAudit', () => {
  it('produces an application.transition audit record with before/after status', () => {
    const app = freshApp(STATUS.EC_REVIEW);
    const rec = buildTransitionAudit(app, STATUS.EC_REVIEW, STATUS.GOVERNMENT_DECISION, { actorId: 'u1', actorRole: 'committee', reason: 'recommend' });
    expect(rec).toMatchObject({
      action: 'application.transition',
      entityType: 'Application',
      entityId: 'a1',
      actorRole: 'committee',
      before: { status: STATUS.EC_REVIEW },
    });
    expect(rec.after.status).toBe(STATUS.GOVERNMENT_DECISION);
  });
});

describe('authorized reopen of a closed/adverse case (brief §9)', () => {
  it('only an authorized DCI Admin / Government role may reopen', () => {
    const app = freshApp(STATUS.REJECTED);
    expect(() => applyAuthorizedReopen(app, { actorRole: 'compliance_officer', reason: 'court order' })).toThrow();
    expect(app.status).toBe(STATUS.REJECTED);
  });

  it('moves a terminal case into Deficiency with a logged reason', () => {
    const app = freshApp(STATUS.WITHDRAWN);
    applyAuthorizedReopen(app, { actorRole: 'govt', actorId: 'g1', reason: 'appeal allowed' });
    expect(app.status).toBe(STATUS.DEFICIENCY);
    expect(app.stateHistory[0]).toMatchObject({ from: STATUS.WITHDRAWN, to: STATUS.DEFICIENCY });
    expect(app.stateHistory[0].metadata.reopen).toBe(true);
  });
});

describe('notification coverage', () => {
  it('every transition target state has a notification plan', () => {
    const targets = new Set();
    for (const tos of Object.values(STATUS_TRANSITIONS)) tos.forEach((t) => targets.add(t));
    for (const t of targets) {
      expect(TRANSITION_PLAN[t], `missing notification plan for ${t}`).toBeTruthy();
    }
  });
});
