import { describe, it, expect } from 'vitest';
import {
  ACTIONS,
  canPerformAction,
  computeAllowedActions,
} from '../src/constants/permissions.js';
import { STATUS } from '../src/constants/workflow.js';
import InspectionAssignment from '../src/models/InspectionAssignment.js';

// Roles under test.
const dci = { _id: 'u-dci', role: 'dci' };
const admin = { _id: 'u-admin', role: 'admin' };
const committee = { _id: 'u-ec', role: 'committee' };
const govt = { _id: 'u-govt', role: 'govt' };
const caseOfficer = { _id: 'u-co', role: 'case_officer' };

const appIn = (status) => ({ _id: 'app-1', status });

describe('RBAC action guard — DCI Admin / Secretariat is a full super-role', () => {
  it('DCI Admin CAN record an EC decision in EC Review (and not in other states)', () => {
    expect(canPerformAction(dci, ACTIONS.EC_DECISION_RECORD, appIn(STATUS.EC_REVIEW))).toBe(true);
    expect(canPerformAction(admin, ACTIONS.EC_DECISION_RECORD, appIn(STATUS.EC_REVIEW))).toBe(true);
    expect(canPerformAction(dci, ACTIONS.EC_DECISION_RECORD, appIn(STATUS.INSPECTION_SCHEDULED))).toBe(false);
  });

  it('DCI Admin CAN record a Government decision / issue LOI / issue LOP in the right state', () => {
    expect(canPerformAction(dci, ACTIONS.GOVERNMENT_DECISION_RECORD, appIn(STATUS.GOVERNMENT_DECISION))).toBe(true);
    expect(canPerformAction(dci, ACTIONS.LOI_ISSUE, appIn(STATUS.GOVERNMENT_DECISION))).toBe(true);
    expect(canPerformAction(dci, ACTIONS.LOP_ISSUE, appIn(STATUS.LETTER_OF_INTENT))).toBe(true);
    // Status gate still applies.
    expect(canPerformAction(dci, ACTIONS.LOI_ISSUE, appIn(STATUS.EC_REVIEW))).toBe(false);
  });

  it('DCI Admin CAN assign an inspection team in Inspection Scheduled (no override needed)', () => {
    expect(canPerformAction(dci, ACTIONS.INSPECTION_ASSIGN_TEAM, appIn(STATUS.INSPECTION_SCHEDULED))).toBe(true);
    expect(canPerformAction(dci, ACTIONS.INSPECTION_ASSIGN_TEAM, appIn(STATUS.EC_REVIEW))).toBe(false);
  });

  it('DCI Admin CAN pass scrutiny in Under Scrutiny', () => {
    expect(canPerformAction(dci, ACTIONS.SCRUTINY_PASS, appIn(STATUS.UNDER_SCRUTINY))).toBe(true);
    expect(canPerformAction(dci, ACTIONS.SCRUTINY_PASS, appIn(STATUS.EC_REVIEW))).toBe(false);
  });

  it('the already-decided contextual guard still blocks a second EC decision', () => {
    const decided = { _id: 'app-1', status: STATUS.EC_REVIEW, decision: { recommendation: 'Recommended' } };
    expect(canPerformAction(dci, ACTIONS.EC_DECISION_RECORD, decided)).toBe(false);
  });

  it('computeAllowedActions for DCI includes EC / Govt / LOI / assign-team in their states', () => {
    const ecActions = computeAllowedActions(dci, appIn(STATUS.EC_REVIEW));
    expect(ecActions).toContain(ACTIONS.EC_DECISION_RECORD);

    const govtActions = computeAllowedActions(dci, appIn(STATUS.GOVERNMENT_DECISION));
    expect(govtActions).toContain(ACTIONS.GOVERNMENT_DECISION_RECORD);
    expect(govtActions).toContain(ACTIONS.LOI_ISSUE);

    const schedActions = computeAllowedActions(dci, appIn(STATUS.INSPECTION_SCHEDULED));
    expect(schedActions).toContain(ACTIONS.INSPECTION_ASSIGN_TEAM);
  });
});

describe('RBAC action guard — workflow roles act only in their own state', () => {
  it('Expert Committee may record an EC decision only in EC Review', () => {
    expect(canPerformAction(committee, ACTIONS.EC_DECISION_RECORD, appIn(STATUS.EC_REVIEW))).toBe(true);
    expect(canPerformAction(committee, ACTIONS.EC_DECISION_RECORD, appIn(STATUS.INSPECTION_SCHEDULED))).toBe(false);
  });

  it('Government may issue LOI in Government Decision and LOP in Letter of Intent/Permission', () => {
    expect(canPerformAction(govt, ACTIONS.LOI_ISSUE, appIn(STATUS.GOVERNMENT_DECISION))).toBe(true);
    expect(canPerformAction(govt, ACTIONS.LOI_ISSUE, appIn(STATUS.LETTER_OF_INTENT))).toBe(false);
    expect(canPerformAction(govt, ACTIONS.LOP_ISSUE, appIn(STATUS.LETTER_OF_INTENT))).toBe(true);
    expect(canPerformAction(govt, ACTIONS.LOP_ISSUE, appIn(STATUS.LETTER_OF_PERMISSION))).toBe(true);
  });

  it('Government cannot record an EC decision', () => {
    expect(canPerformAction(govt, ACTIONS.EC_DECISION_RECORD, appIn(STATUS.EC_REVIEW))).toBe(false);
  });

  it('Case Officer may assign a team & approve the schedule only in Inspection Scheduled', () => {
    expect(canPerformAction(caseOfficer, ACTIONS.INSPECTION_ASSIGN_TEAM, appIn(STATUS.INSPECTION_SCHEDULED))).toBe(true);
    expect(canPerformAction(caseOfficer, ACTIONS.INSPECTION_APPROVE_SCHEDULE, appIn(STATUS.INSPECTION_SCHEDULED))).toBe(true);
    expect(canPerformAction(caseOfficer, ACTIONS.INSPECTION_ASSIGN_TEAM, appIn(STATUS.EC_REVIEW))).toBe(false);
  });

  it('Case Officer cannot record an EC decision or issue an LOI', () => {
    expect(canPerformAction(caseOfficer, ACTIONS.EC_DECISION_RECORD, appIn(STATUS.EC_REVIEW))).toBe(false);
    expect(canPerformAction(caseOfficer, ACTIONS.LOI_ISSUE, appIn(STATUS.GOVERNMENT_DECISION))).toBe(false);
  });

  it('computeAllowedActions for Case Officer at Inspection Scheduled includes assign-team', () => {
    const actions = computeAllowedActions(caseOfficer, appIn(STATUS.INSPECTION_SCHEDULED));
    expect(actions).toContain(ACTIONS.INSPECTION_ASSIGN_TEAM);
    expect(actions).toContain(ACTIONS.INSPECTION_APPROVE_SCHEDULE);
  });
});

describe('Inspection assignment gates (≥2 assessors + 1 observer + COI clear)', () => {
  // Valid 24-hex ObjectId strings (Mongoose drops invalid casts silently).
  const AS1 = '000000000000000000000a01';
  const AS2 = '000000000000000000000a02';
  const OB1 = '000000000000000000000b01';
  const clearCoi = (assessorIds, observerId) => [
    ...assessorIds.map((id) => ({ userId: id, role: 'assessor', declared: true, hasConflict: false })),
    { userId: observerId, role: 'observer', declared: true, hasConflict: false },
  ];

  it('a complete, COI-clear, approved assignment with credentials is ready', () => {
    const a = new InspectionAssignment({
      applicationId: 'app-1',
      assessors: [AS1, AS2],
      observer: OB1,
      schedule: [{ date: new Date(), scope: 'full' }],
      coiDeclarations: clearCoi([AS1, AS2], OB1),
      caseOfficerApproved: true,
      visitCredentials: 'VISIT-ABCDE',
    });
    const g = a.gateStatus();
    expect(g.teamComplete).toBe(true);
    expect(g.coiClear).toBe(true);
    expect(g.scheduled).toBe(true);
    expect(g.ready).toBe(true);
  });

  it('a single assessor fails the team-complete gate', () => {
    const a = new InspectionAssignment({
      applicationId: 'app-1',
      assessors: [AS1],
      observer: OB1,
      schedule: [{ date: new Date(), scope: 'full' }],
      coiDeclarations: clearCoi([AS1], OB1),
      caseOfficerApproved: true,
      visitCredentials: 'VISIT-ABCDE',
    });
    const g = a.gateStatus();
    expect(g.teamComplete).toBe(false);
    expect(g.ready).toBe(false);
  });

  it('a missing observer fails the team-complete gate', () => {
    const a = new InspectionAssignment({
      applicationId: 'app-1',
      assessors: [AS1, AS2],
      schedule: [{ date: new Date(), scope: 'full' }],
      coiDeclarations: [
        { userId: AS1, role: 'assessor', declared: true, hasConflict: false },
        { userId: AS2, role: 'assessor', declared: true, hasConflict: false },
      ],
      caseOfficerApproved: true,
      visitCredentials: 'VISIT-ABCDE',
    });
    expect(a.gateStatus().teamComplete).toBe(false);
  });

  it('a declared conflict of interest fails the COI gate', () => {
    const a = new InspectionAssignment({
      applicationId: 'app-1',
      assessors: [AS1, AS2],
      observer: OB1,
      schedule: [{ date: new Date(), scope: 'full' }],
      coiDeclarations: [
        { userId: AS1, role: 'assessor', declared: true, hasConflict: true, conflictReason: 'alumnus' },
        { userId: AS2, role: 'assessor', declared: true, hasConflict: false },
        { userId: OB1, role: 'observer', declared: true, hasConflict: false },
      ],
      caseOfficerApproved: true,
      visitCredentials: 'VISIT-ABCDE',
    });
    const g = a.gateStatus();
    expect(g.coiClear).toBe(false);
    expect(g.ready).toBe(false);
  });

  it('without case-officer approval / credentials the assignment is not ready', () => {
    const a = new InspectionAssignment({
      applicationId: 'app-1',
      assessors: [AS1, AS2],
      observer: OB1,
      schedule: [{ date: new Date(), scope: 'full' }],
      coiDeclarations: clearCoi([AS1, AS2], OB1),
      caseOfficerApproved: false,
    });
    const g = a.gateStatus();
    expect(g.caseOfficerApproved).toBe(false);
    expect(g.credentialsIssued).toBe(false);
    expect(g.ready).toBe(false);
  });
});
