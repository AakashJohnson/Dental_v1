// ─────────────────────────────────────────────────────────────────────────────
// Canonical workflow constants — the SINGLE source of truth for the backend
// state machine. Mirrors docs/files/03_Workflow_and_State_Machine.md exactly.
//
// Nothing in the backend may define application statuses, transitions, workflow
// types, or EC decision vocabulary outside this file. The application lifecycle
// is ONE 13-state machine (+ adverse terminals) serving 7 workflow types.
// ─────────────────────────────────────────────────────────────────────────────

// ── The canonical states (doc 03 §2) ────────────────────────────────────────
export const STATUS = {
  DRAFT: 'Draft',
  SUBMITTED: 'Submitted',
  UNDER_SCRUTINY: 'Under Scrutiny',
  INSPECTION_SCHEDULED: 'Inspection Scheduled',
  AI_INSPECTION: 'AI Inspection',
  AI_OBSERVER: 'AI + Observer',
  ASSESSOR_REVIEW: 'Assessor Review',
  EC_REVIEW: 'EC Review',
  DEFICIENCY: 'Deficiency',
  GOVERNMENT_DECISION: 'Government Decision',
  LETTER_OF_INTENT: 'Letter of Intent',
  LETTER_OF_PERMISSION: 'Letter of Permission',
  APPROVED: 'Approved',
  // Adverse terminals (doc 03 §8 · §16A / Reg. 11A)
  REJECTED: 'Rejected',
  WITHDRAWN: 'Withdrawn',
  STOPPED: 'Stopped',
};

export const APPLICATION_STATUS = Object.values(STATUS);

export const TERMINAL_STATES = [STATUS.APPROVED, STATUS.REJECTED, STATUS.WITHDRAWN, STATUS.STOPPED];

// ── The canonical transition graph (doc 03 §6) ──────────────────────────────
// EVERY allowed move. Anything not listed here is rejected by the engine.
// The clarification loop at Under Scrutiny is modelled as a sub-field, not a
// status, so the application stays in Under Scrutiny while the applicant replies.
export const STATUS_TRANSITIONS = {
  [STATUS.DRAFT]: [STATUS.SUBMITTED],
  [STATUS.SUBMITTED]: [STATUS.DRAFT, STATUS.UNDER_SCRUTINY, STATUS.REJECTED],
  [STATUS.UNDER_SCRUTINY]: [STATUS.INSPECTION_SCHEDULED, STATUS.REJECTED],
  [STATUS.INSPECTION_SCHEDULED]: [STATUS.AI_INSPECTION],
  [STATUS.AI_INSPECTION]: [STATUS.AI_OBSERVER],
  [STATUS.AI_OBSERVER]: [STATUS.ASSESSOR_REVIEW],
  [STATUS.ASSESSOR_REVIEW]: [STATUS.EC_REVIEW],
  [STATUS.EC_REVIEW]: [STATUS.DEFICIENCY, STATUS.GOVERNMENT_DECISION],
  [STATUS.DEFICIENCY]: [STATUS.INSPECTION_SCHEDULED],
  [STATUS.GOVERNMENT_DECISION]: [
    STATUS.LETTER_OF_INTENT,
    STATUS.REJECTED,
    STATUS.WITHDRAWN,
    STATUS.STOPPED,
  ],
  [STATUS.LETTER_OF_INTENT]: [STATUS.LETTER_OF_PERMISSION],
  [STATUS.LETTER_OF_PERMISSION]: [STATUS.APPROVED],
  [STATUS.APPROVED]: [],
  [STATUS.REJECTED]: [],
  [STATUS.WITHDRAWN]: [],
  [STATUS.STOPPED]: [],
};

// Ordered spine for progress bars / guidance (excludes adverse terminals).
export const PROGRESS_STEPS = [
  STATUS.DRAFT,
  STATUS.SUBMITTED,
  STATUS.UNDER_SCRUTINY,
  STATUS.INSPECTION_SCHEDULED,
  STATUS.AI_INSPECTION,
  STATUS.AI_OBSERVER,
  STATUS.ASSESSOR_REVIEW,
  STATUS.EC_REVIEW,
  STATUS.GOVERNMENT_DECISION,
  STATUS.LETTER_OF_INTENT,
  STATUS.LETTER_OF_PERMISSION,
  STATUS.APPROVED,
];

// ── The 7 workflow types (doc 03 §4 · brief). value === DB key string. ───────
export const WORKFLOW_TYPES = {
  WORKFLOW_1_NEW_COLLEGE_FIRST_PG: 'WORKFLOW_1_NEW_COLLEGE_FIRST_PG',
  WORKFLOW_2_INCREASE_BDS_MDS_SEATS: 'WORKFLOW_2_INCREASE_BDS_MDS_SEATS',
  WORKFLOW_3_RENEWAL_BDS_MDS: 'WORKFLOW_3_RENEWAL_BDS_MDS',
  WORKFLOW_4_RECOGNITION_BDS_MDS: 'WORKFLOW_4_RECOGNITION_BDS_MDS',
  WORKFLOW_5_PRE_PG_INSPECTION: 'WORKFLOW_5_PRE_PG_INSPECTION',
  WORKFLOW_6_PERIODIC_INSPECTION: 'WORKFLOW_6_PERIODIC_INSPECTION',
  WORKFLOW_7_COMPLIANCE_VERIFICATION: 'WORKFLOW_7_COMPLIANCE_VERIFICATION',
};

export const WORKFLOW_KEYS = Object.values(WORKFLOW_TYPES);

// Workflows only a NEW / unregistered applicant may start.
export const NEW_COLLEGE_WORKFLOWS = [WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG];
// Workflows only a REGISTERED / approved college may start (WF7 excluded — system-only).
export const REGISTERED_COLLEGE_WORKFLOWS = [
  WORKFLOW_TYPES.WORKFLOW_2_INCREASE_BDS_MDS_SEATS,
  WORKFLOW_TYPES.WORKFLOW_3_RENEWAL_BDS_MDS,
  WORKFLOW_TYPES.WORKFLOW_4_RECOGNITION_BDS_MDS,
  WORKFLOW_TYPES.WORKFLOW_5_PRE_PG_INSPECTION,
  WORKFLOW_TYPES.WORKFLOW_6_PERIODIC_INSPECTION,
];
// System-created only — never applicant-selectable.
export const SYSTEM_ONLY_WORKFLOWS = [WORKFLOW_TYPES.WORKFLOW_7_COMPLIANCE_VERIFICATION];

// Workflows needing a fresh medical-college / hospital attachment before submit.
export const NEEDS_MEDICAL_ATTACHMENT = [
  WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG,
  WORKFLOW_TYPES.WORKFLOW_2_INCREASE_BDS_MDS_SEATS,
  WORKFLOW_TYPES.WORKFLOW_5_PRE_PG_INSPECTION,
  WORKFLOW_TYPES.WORKFLOW_4_RECOGNITION_BDS_MDS,
];

// ── EC decision vocabulary (doc 03 §7 approval matrix · brief) ───────────────
// Decisions MUST come from this list; free text is rationale only.
export const EC_DECISIONS = {
  APPROVE: 'APPROVE',
  APPROVE_ON_UNDERTAKING: 'APPROVE_ON_UNDERTAKING',
  ASK_COMPLIANCE: 'ASK_COMPLIANCE',
  NOT_GRANTED_TILL_DEFICIENCIES_RECTIFIED: 'NOT_GRANTED_TILL_DEFICIENCIES_RECTIFIED',
  PARTIAL_APPROVAL_OR_RESTRAIN_CAPACITY: 'PARTIAL_APPROVAL_OR_RESTRAIN_CAPACITY',
  REFUSE: 'REFUSE',
  WITHDRAW_OR_STOP_ADMISSION: 'WITHDRAW_OR_STOP_ADMISSION',
};

export const EC_DECISION_VALUES = Object.values(EC_DECISIONS);

// EC decision → { next state, severity, recommendation, flags } (doc 03 §7).
export const EC_DECISION_ACTION = {
  [EC_DECISIONS.APPROVE]: {
    next: STATUS.GOVERNMENT_DECISION,
    recommendation: 'Recommended',
    severity: 'none',
  },
  [EC_DECISIONS.APPROVE_ON_UNDERTAKING]: {
    next: STATUS.GOVERNMENT_DECISION,
    recommendation: 'Conditional',
    severity: 'minor',
    requiresUndertaking: true,
  },
  [EC_DECISIONS.ASK_COMPLIANCE]: {
    next: STATUS.DEFICIENCY,
    recommendation: 'Deficient',
    severity: 'moderate',
    spawnsComplianceWorkflow: true,
  },
  [EC_DECISIONS.NOT_GRANTED_TILL_DEFICIENCIES_RECTIFIED]: {
    next: STATUS.DEFICIENCY,
    recommendation: 'Deficient',
    severity: 'major',
    spawnsComplianceWorkflow: true,
  },
  [EC_DECISIONS.PARTIAL_APPROVAL_OR_RESTRAIN_CAPACITY]: {
    next: STATUS.GOVERNMENT_DECISION,
    recommendation: 'Conditional',
    severity: 'gross',
    restrainsCapacity: true,
  },
  [EC_DECISIONS.REFUSE]: {
    next: STATUS.GOVERNMENT_DECISION,
    recommendation: 'Rejected',
    severity: 'gross',
    recommendsReject: true,
  },
  [EC_DECISIONS.WITHDRAW_OR_STOP_ADMISSION]: {
    next: STATUS.GOVERNMENT_DECISION,
    recommendation: 'Rejected',
    severity: 'adverse',
    adverse: true,
    requiresHearing: true,
  },
};

// Government decision vocabulary acting on an EC recommendation at GOVERNMENT_DECISION.
export const GOVT_DECISIONS = {
  ISSUE_LOI: 'ISSUE_LOI',
  REJECT: 'REJECT',
  WITHDRAW: 'WITHDRAW',
  STOP_ADMISSIONS: 'STOP_ADMISSIONS',
};
export const GOVT_DECISION_ACTION = {
  [GOVT_DECISIONS.ISSUE_LOI]: STATUS.LETTER_OF_INTENT,
  [GOVT_DECISIONS.REJECT]: STATUS.REJECTED,
  [GOVT_DECISIONS.WITHDRAW]: STATUS.WITHDRAWN,
  [GOVT_DECISIONS.STOP_ADMISSIONS]: STATUS.STOPPED,
};

// ── Legacy → canonical maps (used only to migrate seeds / frontend demo data) ─
export const LEGACY_WORKFLOW_KEY_MAP = {
  establishment: WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG,
  'seat-increase': WORKFLOW_TYPES.WORKFLOW_2_INCREASE_BDS_MDS_SEATS,
  renewal: WORKFLOW_TYPES.WORKFLOW_3_RENEWAL_BDS_MDS,
  recognition: WORKFLOW_TYPES.WORKFLOW_4_RECOGNITION_BDS_MDS,
  'pre-pg': WORKFLOW_TYPES.WORKFLOW_5_PRE_PG_INSPECTION,
  periodic: WORKFLOW_TYPES.WORKFLOW_6_PERIODIC_INSPECTION,
  compliance: WORKFLOW_TYPES.WORKFLOW_7_COMPLIANCE_VERIFICATION,
};

export const LEGACY_STATUS_MAP = {
  Draft: STATUS.DRAFT,
  Submitted: STATUS.SUBMITTED,
  'AI Review': STATUS.UNDER_SCRUTINY,
  'Under Scrutiny': STATUS.UNDER_SCRUTINY,
  'Deficiency Raised': STATUS.DEFICIENCY,
  'Compliance Submitted': STATUS.DEFICIENCY,
  'Virtual Observer Assigned': STATUS.INSPECTION_SCHEDULED,
  'Inspection Scheduled': STATUS.INSPECTION_SCHEDULED,
  'Walkthrough Awaiting': STATUS.INSPECTION_SCHEDULED,
  'Walkthrough Done': STATUS.AI_INSPECTION,
  'Inspection Started': STATUS.AI_INSPECTION,
  'AI Analysed': STATUS.AI_OBSERVER,
  'Observer Review': STATUS.AI_OBSERVER,
  'Inspection Completed': STATUS.AI_OBSERVER,
  'Report Generated': STATUS.ASSESSOR_REVIEW,
  'Assessor Review': STATUS.ASSESSOR_REVIEW,
  'EC Review': STATUS.EC_REVIEW,
  'Awaiting Government': STATUS.GOVERNMENT_DECISION,
  'LoI Issued': STATUS.LETTER_OF_INTENT,
  'Permission Issued': STATUS.LETTER_OF_PERMISSION,
  Approved: STATUS.APPROVED,
  Rejected: STATUS.REJECTED,
  Withdrawn: STATUS.WITHDRAWN,
  Stopped: STATUS.STOPPED,
};

export function canonicalStatus(value) {
  return LEGACY_STATUS_MAP[value] || value;
}
export function canonicalWorkflowKey(value) {
  return LEGACY_WORKFLOW_KEY_MAP[value] || value;
}
