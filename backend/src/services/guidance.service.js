import { STATUS, PROGRESS_STEPS } from '../constants/workflow.js';
import { computeAllowedActions, visibleSectionsFor } from '../constants/permissions.js';

// ─────────────────────────────────────────────────────────────────────────────
// Role-aware dashboard workflow guidance. For a given (role × state) it answers
// "what must I do next?" so every user always knows their next required action
// (doc 03 §9 · brief §4).
// ─────────────────────────────────────────────────────────────────────────────

// next action per state, keyed by role. `_` = default for any other role.
const GUIDANCE = {
  [STATUS.DRAFT]: {
    applicant: 'Complete the form, upload annexures, pay the fee, and submit.',
    _: 'Awaiting the applicant to complete and submit the application.',
  },
  [STATUS.SUBMITTED]: {
    case_officer: 'Verify the package is complete and forward it to the Council.',
    scrutiny_officer: 'A new case is incoming for technical scrutiny.',
    applicant: 'Submitted. Await government intake and forwarding to the Council.',
    _: 'Application submitted — awaiting government intake.',
  },
  [STATUS.UNDER_SCRUTINY]: {
    scrutiny_officer: 'Run the scrutiny checklist; pass, request clarification, or reject.',
    applicant: 'If a clarification is requested, reply within the deadline.',
    _: 'Technical scrutiny in progress.',
  },
  [STATUS.INSPECTION_SCHEDULED]: {
    case_officer: 'Assign ≥2 assessors + 1 observer, clear COI, and approve the schedule.',
    assessor: 'Review your assignment, declare COI, and prepare for the on-site visit.',
    observer: 'Review your assignment and declare any conflict of interest.',
    applicant: 'An inspection has been scheduled — prepare the institution for the visit.',
    _: 'Inspection scheduling in progress.',
  },
  [STATUS.AI_INSPECTION]: {
    assessor: 'Capture the on-site walkthrough; run AI analysis to produce findings.',
    applicant: 'The AI inspection is underway.',
    _: 'AI capture in progress.',
  },
  [STATUS.AI_OBSERVER]: {
    observer: 'Verify each AI finding (accept / flag / override), then sign off.',
    assessor: 'Awaiting observer verification of AI findings.',
    applicant: 'AI findings are under independent observer verification.',
    _: 'Observer verification in progress.',
  },
  [STATUS.ASSESSOR_REVIEW]: {
    assessor: 'Assemble the Joint Assessment Report, apply overrides with reasons, and co-sign (both assessors, within 24h).',
    applicant: 'Assessors are finalising the report.',
    _: 'Assessor report being finalised.',
  },
  [STATUS.EC_REVIEW]: {
    committee: 'Review the deficiency list + risk score + evidence and record a decision (vocabulary only).',
    applicant: 'The report is before the Expert Committee.',
    _: 'EC decision pending.',
  },
  [STATUS.DEFICIENCY]: {
    applicant: 'Submit per-line compliance responses + evidence before the deadline.',
    compliance_officer: 'Validate the applicant compliance and trigger re-verification.',
    _: 'Awaiting applicant compliance.',
  },
  [STATUS.GOVERNMENT_DECISION]: {
    govt: 'Act on the EC recommendation: issue the LOI, reject, or record an adverse order.',
    applicant: 'The recommendation is with the Central Government.',
    _: 'Government decision pending.',
  },
  [STATUS.LETTER_OF_INTENT]: {
    applicant: 'Accept the conditions and furnish a valid performance bank guarantee.',
    govt: 'Awaiting LOI acceptance + bank guarantee, then issue the LOP.',
    _: 'Awaiting LOI acceptance + bank guarantee.',
  },
  [STATUS.LETTER_OF_PERMISSION]: {
    govt: 'Issue / finalise the Letter of Permission.',
    applicant: 'Your Letter of Permission is being issued.',
    _: 'Letter of Permission issued.',
  },
  [STATUS.APPROVED]: { _: 'Approved. No further action — next obligation will be scheduled automatically.' },
  [STATUS.REJECTED]: { _: 'Application rejected (terminal).' },
  [STATUS.WITHDRAWN]: { _: 'Recognition withdrawn (terminal adverse).' },
  [STATUS.STOPPED]: { _: 'Admissions stopped (terminal adverse).' },
};

// Which role the workflow is currently waiting on (for "pendingUsers").
const WAITING_ON = {
  [STATUS.DRAFT]: ['applicant'],
  [STATUS.SUBMITTED]: ['case_officer'],
  [STATUS.UNDER_SCRUTINY]: ['scrutiny_officer'],
  [STATUS.INSPECTION_SCHEDULED]: ['case_officer'],
  [STATUS.AI_INSPECTION]: ['assessor'],
  [STATUS.AI_OBSERVER]: ['observer'],
  [STATUS.ASSESSOR_REVIEW]: ['assessor'],
  [STATUS.EC_REVIEW]: ['committee'],
  [STATUS.DEFICIENCY]: ['applicant', 'compliance_officer'],
  [STATUS.GOVERNMENT_DECISION]: ['govt'],
  [STATUS.LETTER_OF_INTENT]: ['applicant'],
  [STATUS.LETTER_OF_PERMISSION]: ['govt'],
};

export function computeGuidance(role, application) {
  const state = application.status;
  const stateGuide = GUIDANCE[state] || {};
  const nextAction = stateGuide[role] || stateGuide._ || 'No action required.';

  const idx = PROGRESS_STEPS.indexOf(state);
  const progressSteps = PROGRESS_STEPS.map((s, i) => ({
    state: s,
    done: idx >= 0 && i < idx,
    current: s === state,
  }));

  // Deadline from clarification or compliance window where relevant.
  let deadline = null;
  if (state === STATUS.UNDER_SCRUTINY && application.clarification?.requested) deadline = application.clarification.deadline || null;
  if (state === STATUS.DEFICIENCY) deadline = application.clarification?.deadline || null;

  const pendingDocuments = (application.deficiencies || [])
    .filter((d) => ['Open', 'Outstanding'].includes(d.status))
    .map((d) => ({ id: d._id, description: d.description, severity: d.severity }));

  // Action vocabulary the viewer may actually perform now (RBAC matrix), NOT
  // the raw next-state edges. Drives the frontend's button rendering.
  const allowedActions = computeAllowedActions({ role }, application);

  return {
    applicationId: application._id,
    applicationNo: application.applicationNo,
    currentState: state,
    workflowType: application.workflowKey,
    viewerRole: role,
    nextAction,
    allowedActions,
    visibleSections: visibleSectionsFor(role),
    blockedReason: null,
    pendingDocuments,
    pendingUsers: WAITING_ON[state] || [],
    deadline,
    notificationMessage: nextAction,
    progressSteps,
  };
}
