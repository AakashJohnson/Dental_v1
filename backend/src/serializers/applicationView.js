// ─────────────────────────────────────────────────────────────────────────────
// Role-based application serializers (DTOs). Controllers MUST NOT return raw
// Application documents — every response goes through serializeFor(role, app).
//
// Full college profile is visible ONLY to: the application owner
// (applicant/college/consultant linked to the case) and DCI / Super Admin /
// Government. Every other role sees only the minimal parameters its job needs
// (doc 03 §9 · brief §5).
//
// Every serialized view also carries the server-computed ACTION ENVELOPE
// (allowedActions / visibleSections / viewerRole / nextAction) so the frontend
// renders buttons ONLY from allowedActions — never from the role name.
// ─────────────────────────────────────────────────────────────────────────────
import { buildActionEnvelope } from '../constants/permissions.js';

function plain(app) {
  if (!app) return app;
  return typeof app.toObject === 'function' ? app.toObject() : app;
}

// Roles that may see the full case + full college profile.
export const FULL_VIEW_ROLES = ['admin', 'dci', 'govt'];

function isOwner(user, app) {
  if (!user || !app) return false;
  if (String(app.applicantUserId) === String(user._id)) return true;
  // Consultant delegated to the application's college.
  if (user.role === 'consultant' && app.collegeId && Array.isArray(user.delegatedColleges)) {
    return user.delegatedColleges.some((c) => String(c) === String(app.collegeId?._id || app.collegeId));
  }
  return false;
}

export function canSeeFullCollege(user, app) {
  return isOwner(user, app) || FULL_VIEW_ROLES.includes(user.role);
}

// Anonymous case code for blind reviewers (assessor / observer).
export function caseCode(id) {
  return 'CASE-' + String(id || '').slice(-6).toUpperCase();
}

function collegeSummaryForCaseOfficer(college) {
  if (!college || typeof college !== 'object') return undefined;
  // Location/specialty/intake only — no financial / trust / private detail.
  return { state: college.state, city: college.city, district: college.district, programs: college.programs, intake: college.intake };
}

const baseFields = (a) => ({
  _id: a._id,
  applicationNo: a.applicationNo,
  workflowKey: a.workflowKey,
  purpose: a.purpose,
  status: a.status,
  academicYear: a.academicYear,
  intakeRequested: a.intakeRequested,
  currentIntake: a.currentIntake,
  proposedIntake: a.proposedIntake,
  createdAt: a.createdAt,
  updatedAt: a.updatedAt,
});

// ── Per-role views ───────────────────────────────────────────────────────────
export function ApplicantApplicationView(app, extra = {}) {
  // Owner sees everything on their own case + their own college profile.
  return { ...plain(app), ...extra };
}
export const AdminApplicationView = ApplicantApplicationView; // full access
export const GovernmentDecisionView = ApplicantApplicationView; // govt sees full dossier

export function ScrutinyApplicationView(app, extra = {}) {
  const a = plain(app);
  return {
    ...baseFields(a),
    submittedAt: a.submittedAt,
    fee: a.fee,
    scrutiny: a.scrutiny,
    clarification: a.clarification,
    medicalAttachment: a.medicalAttachment, // gating/statutory info
    aiReview: a.aiReview, // completeness screen
    documents: extra.documents,
    sla: extra.sla,
  };
}

export function CaseOfficerApplicationView(app, extra = {}) {
  const a = plain(app);
  return {
    ...baseFields(a),
    college: collegeSummaryForCaseOfficer(a.collegeId),
    scheduling: { status: a.status },
    sla: extra.sla,
    assignment: extra.assignment,
  };
}

export function AssessorInspectionView(app, extra = {}) {
  const a = plain(app);
  // Blind to college identity & financials — only what's needed to inspect.
  return {
    _id: a._id,
    caseCode: caseCode(a._id),
    workflowKey: a.workflowKey,
    purpose: a.purpose,
    status: a.status,
    intakeRequested: a.intakeRequested,
    proposedIntake: a.proposedIntake,
    location: typeof a.collegeId === 'object' ? { state: a.collegeId?.state, city: a.collegeId?.city } : undefined,
    assignment: extra.assignment,
    report: extra.report,
  };
}

export function ObserverAIFindingView(app, extra = {}) {
  const a = plain(app);
  // Observer sees only AI findings / evidence / exception queue — no profile.
  return {
    _id: a._id,
    caseCode: caseCode(a._id),
    status: a.status,
    findings: extra.findings,
  };
}

export function ECReviewView(app, extra = {}) {
  const a = plain(app);
  // Deficiency list + risk score + evidence summary + report summary + vocabulary.
  return {
    _id: a._id,
    applicationNo: a.applicationNo,
    workflowKey: a.workflowKey,
    status: a.status,
    deficiencies: (a.deficiencies || []).map((d) => ({
      _id: d._id, clause: d.clause, description: d.description, severity: d.severity, status: d.status, round: d.round,
    })),
    riskScore: a.decision?.riskScore,
    severityBand: a.decision?.severityBand,
    decision: a.decision,
    reportSummary: extra.reportSummary,
    evidenceLinks: extra.evidenceLinks,
  };
}

export function ComplianceOfficerView(app, extra = {}) {
  const a = plain(app);
  return {
    _id: a._id,
    applicationNo: a.applicationNo,
    workflowKey: a.workflowKey,
    status: a.status,
    complianceRound: a.complianceRound,
    sourceApplicationId: a.sourceApplicationId,
    deficiencies: a.deficiencies,
    clarification: a.clarification,
    sla: extra.sla,
  };
}

const DISPATCH = {
  applicant: ApplicantApplicationView,
  college: ApplicantApplicationView,
  consultant: ApplicantApplicationView,
  university: ApplicantApplicationView,
  admin: AdminApplicationView,
  dci: AdminApplicationView,
  govt: GovernmentDecisionView,
  scrutiny_officer: ScrutinyApplicationView,
  case_officer: CaseOfficerApplicationView,
  assessor: AssessorInspectionView,
  inspector: AssessorInspectionView,
  observer: ObserverAIFindingView,
  committee: ECReviewView,
  compliance_officer: ComplianceOfficerView,
};

// Attach the server-computed action envelope (allowedActions etc.) so the UI
// renders buttons from data, never from the role name (brief §3/§8).
function withEnvelope(user, app, view) {
  if (!view) return view;
  const env = buildActionEnvelope(user, app);
  return {
    ...view,
    viewerRole: env.viewerRole,
    allowedActions: env.allowedActions,
    visibleSections: env.visibleSections,
    nextAction: env.nextAction,
    blockedReason: env.blockedReason,
  };
}

// Dispatch to the right view for the caller. Owners always get the full view.
export function serializeFor(user, app, extra = {}) {
  if (!user || !app) return null;
  const view = isOwner(user, app)
    ? ApplicantApplicationView(app, extra)
    : (DISPATCH[user.role] || ScrutinyApplicationView)(app, extra);
  return withEnvelope(user, app, view);
}

export function serializeListFor(user, apps, extra = {}) {
  return (apps || []).map((a) => serializeFor(user, a, extra));
}
