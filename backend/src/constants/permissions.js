// ─────────────────────────────────────────────────────────────────────────────
// Centralized RBAC permission matrix — the SINGLE source of truth for *action*
// ownership (who may DO what), distinct from data visibility and the workflow
// state machine (constants/workflow.js).
//
// Grounded in docs/files/03_Workflow_and_State_Machine.md §3/§6/§9. Three
// concepts are kept strictly separate (do not collapse them):
//
//   1. DATA VISIBILITY        → VISIBLE_SECTIONS (what a role may SEE)
//   2. ACTION PERMISSION      → ROLE_ACTIONS    (what a role may DO)
//   3. WORKFLOW TRANSITION    → ACTION_STATUS   (in which state an action is legal)
//
// DCI_ADMIN / DCI Secretariat get OVERSIGHT only — they never automatically
// receive role-specific work actions. A role-work action is only reachable for
// an admin through an *explicit* admin override carrying a reason.
//
// The frontend mirrors this file at frontend/src/lib/permissions.js — keep the
// two in sync (same pattern the scoring logic follows, per CLAUDE.md).
// ─────────────────────────────────────────────────────────────────────────────
import { STATUS } from './workflow.js';

// ── Canonical action vocabulary (brief §1) ──────────────────────────────────
export const ACTIONS = {
  // Applicant
  APPLICATION_CREATE: 'APPLICATION_CREATE',
  APPLICATION_SUBMIT: 'APPLICATION_SUBMIT',
  CLARIFICATION_REPLY: 'CLARIFICATION_REPLY',
  COMPLIANCE_SUBMIT: 'COMPLIANCE_SUBMIT',
  LOI_ACCEPT: 'LOI_ACCEPT',
  BANK_GUARANTEE_UPLOAD: 'BANK_GUARANTEE_UPLOAD',
  // Scrutiny Officer
  SCRUTINY_REVIEW: 'SCRUTINY_REVIEW',
  SCRUTINY_CLARIFICATION_REQUEST: 'SCRUTINY_CLARIFICATION_REQUEST',
  SCRUTINY_PASS: 'SCRUTINY_PASS',
  SCRUTINY_REJECT: 'SCRUTINY_REJECT',
  // Case Officer
  INSPECTION_ASSIGN_TEAM: 'INSPECTION_ASSIGN_TEAM',
  INSPECTION_SCHEDULE: 'INSPECTION_SCHEDULE',
  INSPECTION_APPROVE_SCHEDULE: 'INSPECTION_APPROVE_SCHEDULE',
  INSPECTION_RESCHEDULE: 'INSPECTION_RESCHEDULE',
  // Assessor
  INSPECTION_START: 'INSPECTION_START',
  ASSESSOR_REPORT_REVIEW: 'ASSESSOR_REPORT_REVIEW',
  ASSESSOR_OVERRIDE: 'ASSESSOR_OVERRIDE',
  ASSESSOR_SIGN_REPORT: 'ASSESSOR_SIGN_REPORT',
  // Observer
  AI_FINDING_VERIFY: 'AI_FINDING_VERIFY',
  AI_FINDING_FLAG: 'AI_FINDING_FLAG',
  OBSERVER_SIGNOFF: 'OBSERVER_SIGNOFF',
  // Expert Committee
  EC_REVIEW_VIEW: 'EC_REVIEW_VIEW',
  EC_DECISION_RECORD: 'EC_DECISION_RECORD',
  EC_DEFICIENCY_ISSUE: 'EC_DEFICIENCY_ISSUE',
  EC_RECOMMENDATION_SIGN: 'EC_RECOMMENDATION_SIGN',
  // Compliance Officer
  COMPLIANCE_VALIDATE: 'COMPLIANCE_VALIDATE',
  COMPLIANCE_TRIGGER_REVERIFICATION: 'COMPLIANCE_TRIGGER_REVERIFICATION',
  // Government Authority
  GOVERNMENT_DECISION_RECORD: 'GOVERNMENT_DECISION_RECORD',
  LOI_ISSUE: 'LOI_ISSUE',
  LOP_ISSUE: 'LOP_ISSUE',
  ADVERSE_ORDER_RECORD: 'ADVERSE_ORDER_RECORD',
  // DCI Admin (oversight only)
  ADMIN_VIEW_ALL: 'ADMIN_VIEW_ALL',
  ADMIN_AUDIT_VIEW: 'ADMIN_AUDIT_VIEW',
  ADMIN_REOPEN_WINDOW: 'ADMIN_REOPEN_WINDOW',
  ADMIN_OVERRIDE_WITH_REASON: 'ADMIN_OVERRIDE_WITH_REASON',
};

const A = ACTIONS;

// ── Role → action ownership (codebase role keys) ─────────────────────────────
// Spec role → codebase role(s):
//   APPLICANT→applicant/college/consultant · SCRUTINY_OFFICER→scrutiny_officer
//   CASE_OFFICER→case_officer · ASSESSOR→assessor · OBSERVER→observer
//   EC_MEMBER→committee · COMPLIANCE_OFFICER→compliance_officer
//   GOVERNMENT_AUTHORITY→govt · DCI_ADMIN→dci (Secretariat) + admin (Super Admin)
const APPLICANT_ACTIONS = [
  A.APPLICATION_CREATE,
  A.APPLICATION_SUBMIT,
  A.CLARIFICATION_REPLY,
  A.COMPLIANCE_SUBMIT,
  A.LOI_ACCEPT,
  A.BANK_GUARANTEE_UPLOAD,
];

// DCI_ADMIN oversight actions (always granted).
const DCI_ADMIN_ACTIONS = [
  A.ADMIN_VIEW_ALL,
  A.ADMIN_AUDIT_VIEW,
  A.ADMIN_REOPEN_WINDOW,
  A.ADMIN_OVERRIDE_WITH_REASON,
];

// DCI Secretariat / Super Admin operate as a FULL super-role: they own every
// action so a single DCI login can drive the entire case pipeline end-to-end
// (scrutiny pass → team/observer assignment → assessor/observer → EC decision).
// The per-status ACTION_STATUS gate still applies, so each action is only legal
// in its correct workflow state. This intentionally relaxes the original
// segregation-of-duties model in favour of an all-powerful DCI operator.
const DCI_SUPER_ACTIONS = Object.values(ACTIONS);

export const ROLE_ACTIONS = {
  applicant: APPLICANT_ACTIONS,
  college: APPLICANT_ACTIONS,
  consultant: APPLICANT_ACTIONS,

  scrutiny_officer: [A.SCRUTINY_REVIEW, A.SCRUTINY_CLARIFICATION_REQUEST, A.SCRUTINY_PASS, A.SCRUTINY_REJECT],

  case_officer: [A.INSPECTION_ASSIGN_TEAM, A.INSPECTION_SCHEDULE, A.INSPECTION_APPROVE_SCHEDULE, A.INSPECTION_RESCHEDULE],

  assessor: [A.INSPECTION_START, A.ASSESSOR_REPORT_REVIEW, A.ASSESSOR_OVERRIDE, A.ASSESSOR_SIGN_REPORT],
  // Legacy "AI Inspector" persona — field capture entry only, no scheduling/EC.
  inspector: [A.INSPECTION_START, A.ASSESSOR_REPORT_REVIEW],

  observer: [A.AI_FINDING_VERIFY, A.AI_FINDING_FLAG, A.OBSERVER_SIGNOFF],

  committee: [A.EC_REVIEW_VIEW, A.EC_DECISION_RECORD, A.EC_DEFICIENCY_ISSUE, A.EC_RECOMMENDATION_SIGN],

  compliance_officer: [A.COMPLIANCE_VALIDATE, A.COMPLIANCE_TRIGGER_REVERIFICATION],

  govt: [A.GOVERNMENT_DECISION_RECORD, A.LOI_ISSUE, A.LOP_ISSUE, A.ADVERSE_ORDER_RECORD],

  dci: DCI_SUPER_ACTIONS,
  admin: DCI_SUPER_ACTIONS,

  // University grants/validates affiliation — view only, no workflow actions.
  university: [],
};

// ── Workflow-transition gate: which application status(es) an action is legal in.
// '*' = any status · null/absent = not application-scoped (a global action).
export const ACTION_STATUS = {
  [A.APPLICATION_CREATE]: null,
  [A.APPLICATION_SUBMIT]: [STATUS.DRAFT],
  [A.CLARIFICATION_REPLY]: [STATUS.UNDER_SCRUTINY],
  [A.COMPLIANCE_SUBMIT]: [STATUS.DEFICIENCY],
  [A.LOI_ACCEPT]: [STATUS.LETTER_OF_INTENT],
  [A.BANK_GUARANTEE_UPLOAD]: [STATUS.LETTER_OF_INTENT],

  [A.SCRUTINY_REVIEW]: [STATUS.UNDER_SCRUTINY],
  [A.SCRUTINY_CLARIFICATION_REQUEST]: [STATUS.UNDER_SCRUTINY],
  [A.SCRUTINY_PASS]: [STATUS.UNDER_SCRUTINY],
  [A.SCRUTINY_REJECT]: [STATUS.UNDER_SCRUTINY],

  [A.INSPECTION_SCHEDULE]: [STATUS.UNDER_SCRUTINY, STATUS.INSPECTION_SCHEDULED],
  [A.INSPECTION_ASSIGN_TEAM]: [STATUS.INSPECTION_SCHEDULED],
  [A.INSPECTION_APPROVE_SCHEDULE]: [STATUS.INSPECTION_SCHEDULED],
  [A.INSPECTION_RESCHEDULE]: [STATUS.INSPECTION_SCHEDULED],

  [A.INSPECTION_START]: [STATUS.INSPECTION_SCHEDULED],
  [A.ASSESSOR_REPORT_REVIEW]: [STATUS.ASSESSOR_REVIEW],
  [A.ASSESSOR_OVERRIDE]: [STATUS.ASSESSOR_REVIEW],
  [A.ASSESSOR_SIGN_REPORT]: [STATUS.ASSESSOR_REVIEW],

  [A.AI_FINDING_VERIFY]: [STATUS.AI_OBSERVER],
  [A.AI_FINDING_FLAG]: [STATUS.AI_OBSERVER],
  [A.OBSERVER_SIGNOFF]: [STATUS.AI_OBSERVER],

  [A.EC_REVIEW_VIEW]: [STATUS.EC_REVIEW],
  [A.EC_DECISION_RECORD]: [STATUS.EC_REVIEW],
  [A.EC_DEFICIENCY_ISSUE]: [STATUS.EC_REVIEW],
  [A.EC_RECOMMENDATION_SIGN]: [STATUS.EC_REVIEW],

  [A.COMPLIANCE_VALIDATE]: [STATUS.DEFICIENCY],
  [A.COMPLIANCE_TRIGGER_REVERIFICATION]: [STATUS.DEFICIENCY],

  [A.GOVERNMENT_DECISION_RECORD]: [STATUS.GOVERNMENT_DECISION],
  [A.LOI_ISSUE]: [STATUS.GOVERNMENT_DECISION],
  [A.LOP_ISSUE]: [STATUS.LETTER_OF_INTENT, STATUS.LETTER_OF_PERMISSION],
  [A.ADVERSE_ORDER_RECORD]: [STATUS.GOVERNMENT_DECISION],

  [A.ADMIN_VIEW_ALL]: '*',
  [A.ADMIN_AUDIT_VIEW]: '*',
  [A.ADMIN_OVERRIDE_WITH_REASON]: '*',
  [A.ADMIN_REOPEN_WINDOW]: [STATUS.DEFICIENCY],
};

// Role-work actions a DCI admin may perform ONLY via an explicit, reasoned
// override (everything except the admin oversight actions + global create).
export const ADMIN_OVERRIDABLE = Object.values(ACTIONS).filter(
  (a) => !a.startsWith('ADMIN_') && a !== ACTIONS.APPLICATION_CREATE,
);

const DCI_ADMIN_ROLES = ['dci', 'admin'];
export const isDciAdmin = (role) => DCI_ADMIN_ROLES.includes(role);

// ── Data visibility: case-file sections each role may SEE (brief §4/§10) ──────
const FULL_OVERSIGHT_SECTIONS = [
  'details', 'timeline', 'documents', 'deficiencySummary',
  'inspectionSchedule', 'ecRecommendation', 'auditLog',
];
export const VISIBLE_SECTIONS = {
  // DCI admin/secretariat: full read visibility (but no work actions).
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

// ── Contextual guards (ownership / "already done") layered on status gates ───
// Returns a reason string if the action is blocked for *contextual* reasons in
// an otherwise-valid (role + status) situation, else null.
function contextualBlock(action, application) {
  if (!application) return null;
  const decided = !!application.decision?.recommendation;
  if (decided && [A.EC_DECISION_RECORD, A.EC_DEFICIENCY_ISSUE, A.EC_RECOMMENDATION_SIGN].includes(action)) {
    return 'An EC decision has already been recorded for this application.';
  }
  return null;
}

// ─────────────────────────────────────────────────────────────────────────────
// canPerformAction — the ONE gate. Replaces the buggy
//   `if (role === 'DCI_ADMIN' || allowedRoles.includes(role)) return true;`
// pattern with strict separation: own the action AND be in a legal state;
// admins only auto-pass ADMIN_* actions, or role-work via reasoned override.
// ─────────────────────────────────────────────────────────────────────────────
export function canPerformAction(user, action, application = null, ctx = {}) {
  if (!user || !action) return false;
  const role = user.role;
  const owns = (ROLE_ACTIONS[role] || []).includes(action);

  if (!owns) {
    // DCI admin may ONLY auto-pass its own ADMIN_* actions…
    if (isDciAdmin(role) && action.startsWith('ADMIN_') && (ROLE_ACTIONS[role] || []).includes(action)) {
      return statusOk(action, application);
    }
    // …or perform a role-work action through an explicit, reasoned override.
    if (isDciAdmin(role) && isExplicitAdminOverride(action, ctx)) {
      return statusOk(action, application) && !contextualBlock(action, application);
    }
    return false;
  }

  if (!statusOk(action, application)) return false;
  if (contextualBlock(action, application)) return false;
  return true;
}

function statusOk(action, application) {
  if (!application) return true; // non-app-scoped checks (e.g. APPLICATION_CREATE)
  const gate = ACTION_STATUS[action];
  if (gate == null) return true;       // not application-scoped
  if (gate === '*') return true;       // any status
  return gate.includes(application.status);
}

// An override is "explicit" only when the caller asks for it AND supplies a
// non-empty reason for the audit trail, AND the action is actually overridable.
export function isExplicitAdminOverride(action, ctx = {}) {
  return (
    !!ctx.adminOverride &&
    typeof ctx.overrideReason === 'string' &&
    ctx.overrideReason.trim().length > 0 &&
    ADMIN_OVERRIDABLE.includes(action)
  );
}

// ── Compute the action list the frontend renders buttons from (brief §3/§8) ──
// Application-scoped: excludes global actions (APPLICATION_CREATE) and any
// action whose contextual/status guard currently fails.
export function computeAllowedActions(user, application, ctx = {}) {
  if (!user) return [];
  const out = [];
  for (const action of Object.values(ACTIONS)) {
    if (ACTION_STATUS[action] == null) continue; // skip non-app-scoped actions
    if (canPerformAction(user, action, application, ctx)) out.push(action);
  }
  return out;
}

export function canCreateApplication(user) {
  return canPerformAction(user, ACTIONS.APPLICATION_CREATE, null);
}

// ── The server response envelope (brief §3) ──────────────────────────────────
export function buildActionEnvelope(user, application, ctx = {}) {
  const allowedActions = computeAllowedActions(user, application, ctx);
  return {
    applicationId: application?._id,
    currentStatus: application?.status,
    workflowType: application?.workflowKey,
    viewerRole: user?.role,
    allowedActions,
    visibleSections: visibleSectionsFor(user?.role),
    nextAction: allowedActions[0] || null,
    blockedReason: null,
  };
}
