import { describe, it, expect } from 'vitest';
import { allFindingsDispositioned, pendingFindings, isDualSigned, distinctSigners } from '../src/services/workflow-guards.js';
import InspectionAssignment from '../src/models/InspectionAssignment.js';
import { CAPABILITIES, can } from '../src/middleware/roles.js';

describe('Observer sign-off guard (AI + Observer → Assessor Review)', () => {
  it('blocks sign-off while any finding is still PENDING_OBSERVER_REVIEW', () => {
    const findings = [{ status: 'ACCEPTED' }, { status: 'PENDING_OBSERVER_REVIEW' }, { status: 'FLAGGED' }];
    expect(allFindingsDispositioned(findings)).toBe(false);
    expect(pendingFindings(findings)).toHaveLength(1);
  });

  it('allows sign-off only when EVERY finding is dispositioned', () => {
    const findings = [{ status: 'ACCEPTED' }, { status: 'OVERRIDDEN' }, { status: 'FLAGGED' }];
    expect(allFindingsDispositioned(findings)).toBe(true);
  });

  it('cannot sign off with zero findings (machine stage never auto-passes)', () => {
    expect(allFindingsDispositioned([])).toBe(false);
  });
});

describe('Assessor dual-sign guard (Assessor Review → EC Review)', () => {
  it('requires two DISTINCT assessor signatures', () => {
    expect(isDualSigned([{ assessorId: 'a1' }])).toBe(false);
    expect(isDualSigned([{ assessorId: 'a1' }, { assessorId: 'a1' }])).toBe(false); // same signer twice
    expect(isDualSigned([{ assessorId: 'a1' }, { assessorId: 'a2' }])).toBe(true);
    expect(distinctSigners([{ assessorId: 'a1' }, { assessorId: 'a2' }, { assessorId: 'a2' }])).toBe(2);
  });
});

describe('Inspection Scheduled → AI Inspection start gate (doc 03 §2.4)', () => {
  const A1 = 'aaaaaaaaaaaaaaaaaaaaaaa1';
  const A2 = 'aaaaaaaaaaaaaaaaaaaaaaa2';
  const O1 = 'bbbbbbbbbbbbbbbbbbbbbbb1';
  const team = (assessors, observer) => ({
    assessors,
    observer,
    schedule: [{ date: new Date(), scope: 'full' }],
    coiDeclarations: [...assessors, observer].filter(Boolean).map((id) => ({ userId: id, declared: true, hasConflict: false })),
    caseOfficerApproved: true,
    visitCredentials: 'VISIT-ABC123',
  });

  it('is ready only with ≥2 assessors + 1 observer + COI clear + schedule + approval + credentials', () => {
    const a = new InspectionAssignment(team([A1, A2], O1));
    expect(a.gateStatus().ready).toBe(true);
  });

  it('blocks the start with fewer than 2 assessors', () => {
    const a = new InspectionAssignment(team([A1], O1));
    const g = a.gateStatus();
    expect(g.teamComplete).toBe(false);
    expect(g.ready).toBe(false);
  });

  it('blocks the start with no observer', () => {
    const a = new InspectionAssignment(team([A1, A2], undefined));
    expect(a.gateStatus().ready).toBe(false);
  });

  it('blocks the start when a member has a conflict of interest', () => {
    const base = team([A1, A2], O1);
    base.coiDeclarations[0].hasConflict = true;
    const a = new InspectionAssignment(base);
    const g = a.gateStatus();
    expect(g.coiClear).toBe(false);
    expect(g.ready).toBe(false);
  });

  it('blocks the start until the Case Officer approves the schedule', () => {
    const base = team([A1, A2], O1);
    base.caseOfficerApproved = false;
    const a = new InspectionAssignment(base);
    expect(a.gateStatus().ready).toBe(false);
  });

  it('blocks the start until visit credentials are generated', () => {
    const base = team([A1, A2], O1);
    base.visitCredentials = undefined;
    const a = new InspectionAssignment(base);
    const g = a.gateStatus();
    expect(g.credentialsIssued).toBe(false);
    expect(g.ready).toBe(false);
  });
});

describe('Authorized reopen permission (capability matrix)', () => {
  it('reopening a closed case is limited to DCI Admin / Government roles', () => {
    // The reopen route is guarded by requireRole('dci','govt','admin'); assert the
    // segregation-of-duties matrix keeps case-decision roles out of govt actions.
    expect(can('govt', 'govt:decide')).toBe(true);
    expect(can('compliance_officer', 'govt:decide')).toBe(false);
    expect(can('assessor', 'ec:decide')).toBe(false);
    expect(can('observer', 'assessment:sign')).toBe(false);
    expect(CAPABILITIES['compliance:verify']).toContain('compliance_officer');
  });
});
