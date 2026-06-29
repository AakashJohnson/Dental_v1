import { describe, it, expect } from 'vitest';
import { serializeFor, canSeeFullCollege } from '../src/serializers/applicationView.js';
import { STATUS } from '../src/constants/workflow.js';

const college = { _id: 'c1', name: 'Secret College', state: 'Maharashtra', city: 'Pune', beds: 120, contactEmail: 'x@y.z' };
const app = {
  _id: 'a1',
  applicationNo: 'APP-1',
  applicantUserId: 'owner1',
  collegeId: college,
  workflowKey: 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG',
  status: STATUS.EC_REVIEW,
  deficiencies: [{ _id: 'd1', clause: 'Reg 6', description: 'short', severity: 'major', status: 'Open' }],
  decision: { riskScore: 42, severityBand: 'major' },
  fee: { amount: 300000 },
};

const owner = { _id: 'owner1', role: 'applicant' };
const dci = { _id: 's1', role: 'dci' };
const assessor = { _id: 's2', role: 'assessor' };
const observer = { _id: 's3', role: 'observer' };
const committee = { _id: 's4', role: 'committee' };

describe('role-based visibility', () => {
  it('the owner sees the full application + college', () => {
    expect(canSeeFullCollege(owner, app)).toBe(true);
    const v = serializeFor(owner, app);
    expect(v.collegeId.name).toBe('Secret College');
    expect(v.fee).toBeTruthy();
  });

  it('DCI admin sees the full college', () => {
    expect(canSeeFullCollege(dci, app)).toBe(true);
  });

  it('assessor is blind to college identity & financials', () => {
    expect(canSeeFullCollege(assessor, app)).toBe(false);
    const v = serializeFor(assessor, app);
    expect(v.caseCode).toMatch(/^CASE-/);
    expect(v.fee).toBeUndefined();
    expect(JSON.stringify(v)).not.toContain('Secret College');
    expect(JSON.stringify(v)).not.toContain('x@y.z');
  });

  it('observer only sees findings + case code', () => {
    const v = serializeFor(observer, app, { findings: [{ item: 'chairs' }] });
    expect(v.caseCode).toMatch(/^CASE-/);
    expect(v.findings).toHaveLength(1);
    expect(JSON.stringify(v)).not.toContain('Secret College');
    expect(v.fee).toBeUndefined();
  });

  it('EC sees deficiency list + risk score + decision vocabulary only', () => {
    const v = serializeFor(committee, app);
    expect(v.deficiencies).toHaveLength(1);
    expect(v.riskScore).toBe(42);
    expect(JSON.stringify(v)).not.toContain('Secret College');
    expect(v.fee).toBeUndefined();
  });
});
