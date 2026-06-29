import { describe, it, expect } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  transitionApplication,
  assertTransition,
  actorMayTransition,
} from '../src/services/application-workflow.service.js';
import { STATUS, STATUS_TRANSITIONS, EC_DECISIONS, EC_DECISION_ACTION } from '../src/constants/workflow.js';

const SRC = fileURLToPath(new URL('../src', import.meta.url));
// Raw assignment of application.status (an assignment `=`, not `==`/`===`).
const ASSIGN = /\bapplication\.status\s*=(?!=)/g;

const read = (rel) => fs.readFileSync(path.join(SRC, rel), 'utf8');
const listJs = (dir) =>
  fs.readdirSync(path.join(SRC, dir)).filter((f) => f.endsWith('.js')).map((f) => `${dir}/${f}`);
const countAssign = (src) => (src.match(ASSIGN) || []).length;

describe('single-mutator invariant (static guard)', () => {
  it('NO controller assigns application.status directly', () => {
    for (const file of listJs('controllers')) {
      expect(countAssign(read(file)), `${file} mutates application.status directly`).toBe(0);
    }
  });

  it('NO business service except the workflow service assigns application.status', () => {
    for (const file of listJs('services')) {
      if (file.endsWith('application-workflow.service.js')) continue;
      expect(countAssign(read(file)), `${file} mutates application.status directly`).toBe(0);
    }
  });

  it('the workflow service has EXACTLY ONE application.status assignment (commitStatus)', () => {
    expect(countAssign(read('services/application-workflow.service.js'))).toBe(1);
  });

  it('NO seed file assigns application.status directly (uses the audited seed helper)', () => {
    for (const file of listJs('seed')) {
      expect(countAssign(read(file)), `${file} mutates application.status directly`).toBe(0);
    }
  });

  it('EC + government controllers drive status only through transitionApplication', () => {
    const ec = read('controllers/ec.controller.js');
    const gov = read('controllers/government.controller.js');
    expect(ec).toContain('transitionApplication');
    expect(gov).toContain('transitionApplication');
  });

  it('the seed migration uses the audited SEED_SYSTEM helper', () => {
    const seed = read('seed/seedDemoDashboardData.js');
    expect(seed).toContain('seedSetCanonicalWorkflowState');
    expect(seed).toContain('SEED_SYSTEM');
    expect(seed).toContain('seedOnly');
  });
});

describe('EC decision routing through the canonical method', () => {
  it('ASK_COMPLIANCE maps to DEFICIENCY via transitionApplication (no raw assignment)', async () => {
    const app = { _id: 'a1', status: STATUS.EC_REVIEW, workflowKey: 'X', deficiencies: [] };
    const next = EC_DECISION_ACTION[EC_DECISIONS.ASK_COMPLIANCE].next;
    expect(next).toBe(STATUS.DEFICIENCY);
    const { application } = await transitionApplication({ application: app, actorRole: 'committee', toStatus: next, action: EC_DECISIONS.ASK_COMPLIANCE });
    expect(application.status).toBe(STATUS.DEFICIENCY);
  });

  it('the EC controller cannot move a case to APPROVED (not a valid EC edge)', () => {
    expect(STATUS_TRANSITIONS[STATUS.EC_REVIEW]).not.toContain(STATUS.APPROVED);
    expect(() => assertTransition(STATUS.EC_REVIEW, STATUS.APPROVED)).toThrow();
  });
});

describe('Government / LOP canonical ordering', () => {
  it('GOVERNMENT DECISION cannot move directly to APPROVED', async () => {
    expect(() => assertTransition(STATUS.GOVERNMENT_DECISION, STATUS.APPROVED)).toThrow();
    expect(actorMayTransition('govt', STATUS.GOVERNMENT_DECISION, STATUS.APPROVED)).toBe(false);
    const app = { _id: 'g1', status: STATUS.GOVERNMENT_DECISION, workflowKey: 'X', deficiencies: [] };
    await expect(transitionApplication({ application: app, actorRole: 'govt', toStatus: STATUS.APPROVED })).rejects.toThrow();
  });

  it('approval follows Government Decision → LOI → LOP → Approved', () => {
    expect(STATUS_TRANSITIONS[STATUS.GOVERNMENT_DECISION]).toContain(STATUS.LETTER_OF_INTENT);
    expect(STATUS_TRANSITIONS[STATUS.LETTER_OF_INTENT]).toEqual([STATUS.LETTER_OF_PERMISSION]);
    expect(STATUS_TRANSITIONS[STATUS.LETTER_OF_PERMISSION]).toEqual([STATUS.APPROVED]);
  });

  it('LOP issuance + approval are government-driven', () => {
    expect(actorMayTransition('govt', STATUS.LETTER_OF_INTENT, STATUS.LETTER_OF_PERMISSION)).toBe(true);
    expect(actorMayTransition('govt', STATUS.LETTER_OF_PERMISSION, STATUS.APPROVED)).toBe(true);
    expect(actorMayTransition('applicant', STATUS.LETTER_OF_PERMISSION, STATUS.APPROVED)).toBe(false);
  });
});
