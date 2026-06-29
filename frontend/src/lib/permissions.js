// ─────────────────────────────────────────────────────────────────────────────
// Frontend MIRROR of backend/src/constants/permissions.js — the single source
// of truth for action ownership. Keep the two in sync (same convention the
// duplicated scoring logic follows, per CLAUDE.md).
//
// The UI must render action buttons ONLY from `allowedActions` (computed here in
// demo mode, or returned by the backend in live mode) — NEVER from the role name
// (no `role === 'dci'`, no `role.includes('DCI')`). Three concepts stay separate:
//   DATA VISIBILITY · ACTION PERMISSION · WORKFLOW-TRANSITION PERMISSION.
// ─────────────────────────────────────────────────────────────────────────────

// Status strings mirror backend constants/workflow.js STATUS values.
const S = {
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
};

export const ACTIONS = {
  APPLICATION_CREATE: 'APPLICATION_CREATE',
  APPLICATION_SUBMIT: 'APPLICATION_SUBMIT',
  CLARIFICATION_REPLY: 'CLARIFICATION_REPLY',
  COMPLIANCE_SUBMIT: 'COMPLIANCE_SUBMIT',
  LOI_ACCEPT: 'LOI_ACCEPT',
  BANK_GUARANTEE_UPLOAD: 'BANK_GUARANTEE_UPLOAD',
  SCRUTINY_REVIEW: 'SCRUTINY_REVIEW',
  SCRUTINY_CLARIFICATION_REQUEST: 'SCRUTINY_CLARIFICATION_REQUEST',
  SCRUTINY_PASS: 'SCRUTINY_PASS',
  SCRUTINY_REJECT: 'SCRUTINY_REJECT',
  INSPECTION_ASSIGN_TEAM: 'INSPECTION_ASSIGN_TEAM',
  INSPECTION_SCHEDULE: 'INSPECTION_SCHEDULE',
  INSPECTION_APPROVE_SCHEDULE: 'INSPECTION_APPROVE_SCHEDULE',
  INSPECTION_RESCHEDULE: 'INSPECTION_RESCHEDULE',
  INSPECTION_START: 'INSPECTION_START',
  ASSESSOR_REPORT_REVIEW: 'ASSESSOR_REPORT_REVIEW',
  ASSESSOR_OVERRIDE: 'ASSESSOR_OVERRIDE',
  ASSESSOR_SIGN_REPORT: 'ASSESSOR_SIGN_REPORT',
  AI_FINDING_VERIFY: 'AI_FINDING_VERIFY',
  AI_FINDING_FLAG: 'AI_FINDING_FLAG',
  OBSERVER_SIGNOFF: 'OBSERVER_SIGNOFF',
  EC_REVIEW_VIEW: 'EC_REVIEW_VIEW',
  EC_DECISION_RECORD: 'EC_DECISION_RECORD',
  EC_DEFICIENCY_ISSUE: 'EC_DEFICIENCY_ISSUE',
  EC_RECOMMENDATION_SIGN: 'EC_RECOMMENDATION_SIGN',
  COMPLIANCE_VALIDATE: 'COMPLIANCE_VALIDATE',
  COMPLIANCE_TRIGGER_REVERIFICATION: 'COMPLIANCE_TRIGGER_REVERIFICATION',
  GOVERNMENT_DECISION_RECORD: 'GOVERNMENT_DECISION_RECORD',
  LOI_ISSUE: 'LOI_ISSUE',
  LOP_ISSUE: 'LOP_ISSUE',
  ADVERSE_ORDER_RECORD: 'ADVERSE_ORDER_RECORD',
  ADMIN_VIEW_ALL: 'ADMIN_VIEW_ALL',
  ADMIN_AUDIT_VIEW: 'ADMIN_AUDIT_VIEW',
  ADMIN_REOPEN_WINDOW: 'ADMIN_REOPEN_WINDOW',
  ADMIN_OVERRIDE_WITH_REASON: 'ADMIN_OVERRIDE_WITH_REASON',
};
const A = ACTIONS;

const APPLICANT_ACTIONS = [
  A.APPLICATION_CREATE, A.APPLICATION_SUBMIT, A.CLARIFICATION_REPLY,
  A.COMPLIANCE_SUBMIT, A.LOI_ACCEPT, A.BANK_GUARANTEE_UPLOAD,
];
const DCI_ADMIN_ACTIONS = [
  A.ADMIN_VIEW_ALL, A.ADMIN_AUDIT_VIEW, A.ADMIN_REOPEN_WINDOW, A.ADMIN_OVERRIDE_WITH_REASON,
];
// DCI Secretariat / Super Admin operate as a FULL super-role (mirror of backend):
// they own every action so one DCI login drives the whole pipeline. The
// per-status ACTION_STATUS gate still keeps each action legal only in its state.
const DCI_SUPER_ACTIONS = Object.values(ACTIONS);

export const ROLE_ACTIONS = {
  applicant: APPLICANT_ACTIONS,
  college: APPLICANT_ACTIONS,
  consultant: APPLICANT_ACTIONS,
  scrutiny_officer: [A.SCRUTINY_REVIEW, A.SCRUTINY_CLARIFICATION_REQUEST, A.SCRUTINY_PASS, A.SCRUTINY_REJECT],
  case_officer: [A.INSPECTION_ASSIGN_TEAM, A.INSPECTION_SCHEDULE, A.INSPECTION_APPROVE_SCHEDULE, A.INSPECTION_RESCHEDULE],
  assessor: [A.INSPECTION_START, A.ASSESSOR_REPORT_REVIEW, A.ASSESSOR_OVERRIDE, A.ASSESSOR_SIGN_REPORT],
  inspector: [A.INSPECTION_START, A.ASSESSOR_REPORT_REVIEW],
  observer: [A.AI_FINDING_VERIFY, A.AI_FINDING_FLAG, A.OBSERVER_SIGNOFF],
  committee: [A.EC_REVIEW_VIEW, A.EC_DECISION_RECORD, A.EC_DEFICIENCY_ISSUE, A.EC_RECOMMENDATION_SIGN],
  compliance_officer: [A.COMPLIANCE_VALIDATE, A.COMPLIANCE_TRIGGER_REVERIFICATION],
  govt: [A.GOVERNMENT_DECISION_RECORD, A.LOI_ISSUE, A.LOP_ISSUE, A.ADVERSE_ORDER_RECORD],
  dci: DCI_SUPER_ACTIONS,
  admin: DCI_SUPER_ACTIONS,
  university: [],
};

export const ACTION_STATUS = {
  [A.APPLICATION_CREATE]: null,
  [A.APPLICATION_SUBMIT]: [S.DRAFT],
  [A.CLARIFICATION_REPLY]: [S.UNDER_SCRUTINY],
  [A.COMPLIANCE_SUBMIT]: [S.DEFICIENCY],
  [A.LOI_ACCEPT]: [S.LETTER_OF_INTENT],
  [A.BANK_GUARANTEE_UPLOAD]: [S.LETTER_OF_INTENT],
  [A.SCRUTINY_REVIEW]: [S.UNDER_SCRUTINY],
  [A.SCRUTINY_CLARIFICATION_REQUEST]: [S.UNDER_SCRUTINY],
  [A.SCRUTINY_PASS]: [S.UNDER_SCRUTINY],
  [A.SCRUTINY_REJECT]: [S.UNDER_SCRUTINY],
  [A.INSPECTION_SCHEDULE]: [S.UNDER_SCRUTINY, S.INSPECTION_SCHEDULED],
  [A.INSPECTION_ASSIGN_TEAM]: [S.INSPECTION_SCHEDULED],
  [A.INSPECTION_APPROVE_SCHEDULE]: [S.INSPECTION_SCHEDULED],
  [A.INSPECTION_RESCHEDULE]: [S.INSPECTION_SCHEDULED],
  [A.INSPECTION_START]: [S.INSPECTION_SCHEDULED],
  [A.ASSESSOR_REPORT_REVIEW]: [S.ASSESSOR_REVIEW],
  [A.ASSESSOR_OVERRIDE]: [S.ASSESSOR_REVIEW],
  [A.ASSESSOR_SIGN_REPORT]: [S.ASSESSOR_REVIEW],
  [A.AI_FINDING_VERIFY]: [S.AI_OBSERVER],
  [A.AI_FINDING_FLAG]: [S.AI_OBSERVER],
  [A.OBSERVER_SIGNOFF]: [S.AI_OBSERVER],
  [A.EC_REVIEW_VIEW]: [S.EC_REVIEW],
  [A.EC_DECISION_RECORD]: [S.EC_REVIEW],
  [A.EC_DEFICIENCY_ISSUE]: [S.EC_REVIEW],
  [A.EC_RECOMMENDATION_SIGN]: [S.EC_REVIEW],
  [A.COMPLIANCE_VALIDATE]: [S.DEFICIENCY],
  [A.COMPLIANCE_TRIGGER_REVERIFICATION]: [S.DEFICIENCY],
  [A.GOVERNMENT_DECISION_RECORD]: [S.GOVERNMENT_DECISION],
  [A.LOI_ISSUE]: [S.GOVERNMENT_DECISION],
  [A.LOP_ISSUE]: [S.LETTER_OF_INTENT, S.LETTER_OF_PERMISSION],
  [A.ADVERSE_ORDER_RECORD]: [S.GOVERNMENT_DECISION],
  [A.ADMIN_VIEW_ALL]: '*',
  [A.ADMIN_AUDIT_VIEW]: '*',
  [A.ADMIN_OVERRIDE_WITH_REASON]: '*',
  [A.ADMIN_REOPEN_WINDOW]: [S.DEFICIENCY],
};

const DCI_ADMIN_ROLES = ['dci', 'admin'];
export const isDciAdmin = (role) => DCI_ADMIN_ROLES.includes(role);

// Data-visibility mirror (brief §4/§10) — case-file sections each role may SEE.
const FULL_OVERSIGHT_SECTIONS = ['details', 'timeline', 'documents', 'deficiencySummary', 'inspectionSchedule', 'ecRecommendation', 'auditLog'];
export const VISIBLE_SECTIONS = {
  dci: FULL_OVERSIGHT_SECTIONS,
  admin: FULL_OVERSIGHT_SECTIONS,
  applicant: ['details', 'timeline', 'documents', 'deficiencySummary', 'ecRecommendation'],
  college: ['details', 'timeline', 'documents', 'deficiencySummary', 'ecRecommendation'],
  consultant: ['details', 'timeline', 'documents', 'deficiencySummary'],
  scrutiny_officer: ['details', 'timeline', 'documents', 'deficiencySummary'],
  case_officer: ['details', 'timeline', 'documents', 'inspectionSchedule', 'deficiencySummary'],
  assessor: ['details', 'inspectionSchedule', 'deficiencySummary'],
  observer: ['inspectionSchedule'],
  committee: ['details', 'timeline', 'deficiencySummary', 'ecRecommendation', 'inspectionSchedule'],
  compliance_officer: ['details', 'timeline', 'deficiencySummary'],
  govt: ['details', 'timeline', 'ecRecommendation', 'deficiencySummary'],
  university: ['details'],
};
export function visibleSectionsFor(role) {
  return VISIBLE_SECTIONS[role] || ['details'];
}

function statusOk(action, application) {
  if (!application) return true;
  const gate = ACTION_STATUS[action];
  if (gate == null) return true;
  if (gate === '*') return true;
  return gate.includes(application.status);
}

function contextualBlock(action, application) {
  if (!application) return false;
  const decided = !!application.decision?.recommendation;
  if (decided && [A.EC_DECISION_RECORD, A.EC_DEFICIENCY_ISSUE, A.EC_RECOMMENDATION_SIGN].includes(action)) return true;
  return false;
}

// canPerformAction — strict: own the action AND be in a legal state. The demo
// UI does NOT surface an admin-override affordance, so a DCI admin only ever
// gets their oversight (ADMIN_*) actions here — never role-work.
export function canPerformAction(user, action, application = null) {
  if (!user || !action) return false;
  const owns = (ROLE_ACTIONS[user.role] || []).includes(action);
  if (!owns) return false;
  if (!statusOk(action, application)) return false;
  if (contextualBlock(action, application)) return false;
  return true;
}

export function computeAllowedActions(user, application) {
  if (!user) return [];
  const out = [];
  for (const action of Object.values(ACTIONS)) {
    if (ACTION_STATUS[action] == null) continue; // skip non-app-scoped actions
    if (canPerformAction(user, action, application)) out.push(action);
  }
  return out;
}

export function canCreateApplication(user) {
  return !!user && (ROLE_ACTIONS[user.role] || []).includes(ACTIONS.APPLICATION_CREATE);
}

// Screen-level capability: does the role OWN this action at all (ignoring the
// per-application status gate)? Used to show/hide whole panels & toolbar buttons
// that aren't tied to one application (e.g. the inspection allocate form).
export function roleOwnsAction(role, action) {
  return (ROLE_ACTIONS[role] || []).includes(action);
}

// Convenience for components: does this application's allowedActions include X?
export function appAllows(application, action) {
  return Array.isArray(application?.allowedActions) && application.allowedActions.includes(action);
}
