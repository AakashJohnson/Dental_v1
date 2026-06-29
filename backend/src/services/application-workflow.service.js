import mongoose from 'mongoose';
import Application from '../models/Application.js';
import Document from '../models/Document.js';
import DocumentType from '../models/DocumentType.js';
import InspectionProforma from '../models/InspectionProforma.js';
import AuditLog from '../models/AuditLog.js';
import { badRequest, forbidden, notFound } from '../utils/ApiError.js';
import { notifyTransition } from './notification.service.js';
import { computeGuidance } from './guidance.service.js';
import {
  STATUS,
  STATUS_TRANSITIONS,
  WORKFLOW_TYPES,
  NEEDS_MEDICAL_ATTACHMENT,
} from '../constants/workflow.js';

// ── Canonical state machine (doc 03 §6) ──────────────────────────────────────
// EVERY application status change MUST pass through applyTransition / transition.
// The allowed transition graph lives in constants/workflow.js — this service is
// the sole gatekeeper that validates a move, validates the actor's role, records
// history, writes an audit log, and emits role-scoped notifications.
export { STATUS_TRANSITIONS };

export function assertTransition(currentStatus, nextStatus) {
  if (currentStatus === nextStatus) return; // idempotent no-op
  const allowed = STATUS_TRANSITIONS[currentStatus] || [];
  if (!allowed.includes(nextStatus)) {
    throw badRequest(
      `Invalid application status transition: ${currentStatus} -> ${nextStatus}`,
      [{ field: 'status', message: `Allowed from ${currentStatus}: ${allowed.join(', ') || 'none (terminal)'}` }]
    );
  }
}

// ── Role-permission map per edge (doc 03 §6 "Responsible role") ──────────────
// Who may DRIVE each edge. admin / dci (super-admin) and the synthetic 'system'
// actor may drive any edge. Pure + exported so it is unit-testable.
const edge = (from, to) => `${from} -> ${to}`;
export const SUPERUSER_ROLES = ['admin', 'dci', 'system'];
export const TRANSITION_ROLES = {
  [edge(STATUS.DRAFT, STATUS.SUBMITTED)]: ['applicant', 'college', 'consultant'],
  [edge(STATUS.SUBMITTED, STATUS.DRAFT)]: ['case_officer', 'govt'],
  [edge(STATUS.SUBMITTED, STATUS.UNDER_SCRUTINY)]: ['applicant', 'college', 'consultant', 'case_officer', 'govt'],
  [edge(STATUS.SUBMITTED, STATUS.REJECTED)]: ['case_officer', 'govt', 'scrutiny_officer'],
  [edge(STATUS.UNDER_SCRUTINY, STATUS.INSPECTION_SCHEDULED)]: ['scrutiny_officer', 'case_officer', 'inspector'],
  [edge(STATUS.UNDER_SCRUTINY, STATUS.REJECTED)]: ['scrutiny_officer', 'case_officer'],
  [edge(STATUS.INSPECTION_SCHEDULED, STATUS.AI_INSPECTION)]: ['assessor', 'inspector'],
  [edge(STATUS.AI_INSPECTION, STATUS.AI_OBSERVER)]: ['assessor', 'inspector', 'observer'],
  [edge(STATUS.AI_OBSERVER, STATUS.ASSESSOR_REVIEW)]: ['observer'],
  [edge(STATUS.ASSESSOR_REVIEW, STATUS.EC_REVIEW)]: ['assessor'],
  [edge(STATUS.EC_REVIEW, STATUS.DEFICIENCY)]: ['committee'],
  [edge(STATUS.EC_REVIEW, STATUS.GOVERNMENT_DECISION)]: ['committee'],
  [edge(STATUS.DEFICIENCY, STATUS.INSPECTION_SCHEDULED)]: ['compliance_officer'],
  [edge(STATUS.GOVERNMENT_DECISION, STATUS.LETTER_OF_INTENT)]: ['govt'],
  [edge(STATUS.GOVERNMENT_DECISION, STATUS.REJECTED)]: ['govt'],
  [edge(STATUS.GOVERNMENT_DECISION, STATUS.WITHDRAWN)]: ['govt'],
  [edge(STATUS.GOVERNMENT_DECISION, STATUS.STOPPED)]: ['govt'],
  [edge(STATUS.LETTER_OF_INTENT, STATUS.LETTER_OF_PERMISSION)]: ['govt'],
  [edge(STATUS.LETTER_OF_PERMISSION, STATUS.APPROVED)]: ['govt'],
};

// Pure role guard for an edge. Returns true if the role may drive from→to.
export function actorMayTransition(actorRole, from, to) {
  if (from === to) return true; // idempotent no-op
  if (SUPERUSER_ROLES.includes(actorRole)) return true;
  const allowed = TRANSITION_ROLES[edge(from, to)] || [];
  return allowed.includes(actorRole);
}

export function assertActorMayTransition(actorRole, from, to) {
  if (!actorMayTransition(actorRole, from, to)) {
    throw forbidden(
      `Role "${actorRole || 'unknown'}" may not move an application ${from} -> ${to}`
    );
  }
}

function dbReady() {
  return mongoose.connection?.readyState === 1;
}

// Pure builder for the per-transition AuditLog record (unit-testable).
export function buildTransitionAudit(application, from, to, { actorId, actorRole, reason, metadata } = {}) {
  return {
    actorId: actorId || undefined,
    actorRole: actorRole || undefined,
    action: 'application.transition',
    entityType: 'Application',
    entityId: application._id,
    before: { status: from },
    after: { status: to, reason, ...(metadata ? { metadata } : {}) },
  };
}

// Fire-and-forget audit write for a transition. Never throws into the request path.
function recordTransitionAudit(application, from, to, opts) {
  try {
    if (!dbReady()) return;
    AuditLog.create(buildTransitionAudit(application, from, to, opts)).catch(() => {});
  } catch {
    // swallow — audit must never break a transition
  }
}

// ── THE single status mutator ────────────────────────────────────────────────
// This is the ONLY function in the entire codebase that assigns
// `application.status`. It records state history, performs the raw assignment,
// and fires the (fire-and-forget) notification + audit. It is private: callers
// reach it exclusively through transitionApplication (validated edge + role) or
// applyAuthorizedReopen (authorized off-graph reopen). Never export it.
function commitStatus(application, from, to, { actorId, actorRole, reason, metadata, offGraph = false } = {}) {
  application.stateHistory = application.stateHistory || [];
  application.stateHistory.push({ from, to, by: actorId, role: actorRole, reason, metadata, at: new Date() });
  application.status = to; // ←─ the single source of truth for status mutation
  // Both fire-and-forget; neither breaks the request path on failure.
  notifyTransition(application, from, to);
  recordTransitionAudit(application, from, to, {
    actorId, actorRole, reason, metadata: offGraph ? { ...(metadata || {}), offGraph: true } : metadata,
  });
  return application;
}

// In-memory edge application: validate edge (+ optionally role), then commit via
// the single mutator. Used by transitionApplication and the inspection start
// path. Does NOT persist — callers go through transitionApplication to save.
// `enforceRole` defaults true so every caller validates the actor by default.
export function applyTransition(application, nextStatus, { user, actorRole, actorId, reason, metadata, enforceRole = true } = {}) {
  const from = application.status;
  const role = actorRole || user?.role;
  const by = actorId || user?._id;
  assertTransition(from, nextStatus);
  if (enforceRole) assertActorMayTransition(role, from, nextStatus);
  if (from !== nextStatus) commitStatus(application, from, nextStatus, { actorId: by, actorRole: role, reason, metadata });
  return application;
}

// ── THE canonical workflow transition (the documented single front door) ─────
// transitionApplication({ applicationId | application, actorId, actorRole,
//                         action, toStatus, reason, metadata, session })
//   1. load application            2. validate current status
//   3. validate the canonical edge 4. validate actor role permission
//   5. workflow-type eligibility   6. (state preconditions asserted by callers)
//   7. update status (single mutator) 8. save  9. audit  10. notify
//   11. return updated application + workflow guidance.
// EVERY controller drives Application workflow state through this method.
export async function transitionApplication({
  applicationId,
  application,
  actorId,
  actorRole,
  action,
  toStatus,
  reason,
  metadata = {},
  session,
} = {}) {
  // 1. Load.
  let app = application;
  if (!app) {
    if (!applicationId) throw badRequest('applicationId (or application) is required');
    app = await Application.findById(applicationId);
    if (!app) throw notFound('Application not found');
  }
  const next = toStatus || action;
  if (!next) throw badRequest('toStatus (or action) is required');

  // 2–4. Validate current status + canonical edge + actor role, then 7. commit
  // via the single mutator (applyTransition records history, notifies, audits).
  applyTransition(app, next, {
    actorId,
    actorRole,
    reason,
    metadata: action ? { ...metadata, action } : metadata,
    enforceRole: true,
  });

  // 8. Persist.
  if (typeof app.save === 'function') await app.save(session ? { session } : undefined);
  // 11. Return the updated application + role-aware workflow guidance.
  return { application: app, guidance: computeGuidance(actorRole, app) };
}

// Back-compat alias for the canonical method.
export const transition = transitionApplication;

// Authorized administrative reopen of a terminal/adverse case (doc 03 §8, brief
// §9): only an authorized DCI Admin / Government Authority may move a Rejected /
// Withdrawn / Stopped case back into the Deficiency state to reopen a compliance
// window. This is an OFF-GRAPH move (Rejected→Deficiency is not a canonical
// edge), so it skips edge validation but still routes through the single
// commitStatus mutator — there is no raw status assignment anywhere else.
export function applyAuthorizedReopen(application, { user, actorRole, actorId, reason, metadata } = {}) {
  const from = application.status;
  const role = actorRole || user?.role;
  const by = actorId || user?._id;
  if (!SUPERUSER_ROLES.includes(role) && role !== 'govt') {
    throw forbidden('Only an authorized DCI Admin / Government Authority may reopen a closed case');
  }
  if (from === STATUS.DEFICIENCY) return application; // already open
  commitStatus(application, from, STATUS.DEFICIENCY, {
    actorId: by,
    actorRole: role,
    reason: `Authorized compliance-window reopen: ${reason}`,
    metadata: { ...(metadata || {}), reopen: true },
    offGraph: true,
  });
  return application;
}

function isRequiredForApplication(type, application) {
  if (!type.isMandatory) return false;
  if (type.requiredForWorkflows?.length && !type.requiredForWorkflows.includes(application.workflowKey)) return false;
  if (type.requiredForIntake?.length && !type.requiredForIntake.includes(application.intakeRequested)) return false;
  return true;
}

export async function getSubmissionReadiness(application) {
  const errors = [];

  for (const field of ['workflowKey', 'purpose', 'intakeRequested', 'academicYear']) {
    if (application[field] === undefined || application[field] === null || application[field] === '') {
      errors.push({ field, message: `${field} is required before submission` });
    }
  }

  if (application.workflowKey !== WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG && !application.collegeId) {
    errors.push({ field: 'collegeId', message: 'collegeId is required for this workflow' });
  }
  if (application.workflowKey === WORKFLOW_TYPES.WORKFLOW_2_INCREASE_BDS_MDS_SEATS) {
    if (application.currentIntake === undefined || application.currentIntake === null) {
      errors.push({ field: 'currentIntake', message: 'currentIntake is required for seat-increase applications' });
    }
    if (application.proposedIntake === undefined || application.proposedIntake === null) {
      errors.push({ field: 'proposedIntake', message: 'proposedIntake is required for seat-increase applications' });
    } else if (Number(application.proposedIntake) <= Number(application.currentIntake || 0)) {
      errors.push({ field: 'proposedIntake', message: 'proposedIntake must be greater than currentIntake' });
    }
  }

  if (application.fee?.status !== 'Paid') {
    errors.push({ field: 'fee.status', message: 'Application fee must be recorded as Paid before submission' });
  }

  const [documentTypes, documents] = await Promise.all([
    DocumentType.find({ isMandatory: true }).select('_id name requiredForWorkflows requiredForIntake isMandatory').lean(),
    Document.find({ applicationId: application._id }).select('documentTypeId status virusScanStatus').lean(),
  ]);

  const acceptableTypeIds = new Set(
    documents
      .filter((document) => !['Rejected', 'ReuploadRequired'].includes(document.status) && document.virusScanStatus !== 'Infected')
      .map((document) => String(document.documentTypeId))
  );

  const missingDocuments = documentTypes
    .filter((type) => isRequiredForApplication(type, application))
    .filter((type) => !acceptableTypeIds.has(String(type._id)))
    .map((type) => ({ documentTypeId: type._id, name: type.name }));

  if (missingDocuments.length) {
    errors.push({
      field: 'documents',
      message: `${missingDocuments.length} mandatory document(s) are missing`,
      missingDocuments,
    });
  }

  // Medical college / hospital distance (Reg 6(2)(h)) — gated AFTER documents.
  if (NEEDS_MEDICAL_ATTACHMENT.includes(application.workflowKey)) {
    const status = application.medicalAttachment?.compliance?.status;
    if (status !== 'Passed' && status !== 'Relaxed') {
      errors.push({
        field: 'medicalAttachment',
        message:
          'Medical college / hospital distance (Reg 6(2)(h)) must be measured and compliant before submission' +
          (status === 'Failed' ? ' — current distance exceeds the limit.' : '.'),
        complianceStatus: status || 'Pending Proof',
      });
    }
  }

  // Inspection proforma must be SUBMITTED (not Draft) before the application can be submitted.
  const proforma = await InspectionProforma.findOne({ applicationId: application._id }).select('status').lean();
  if (!proforma || !['Submitted', 'Verified'].includes(proforma.status)) {
    errors.push({
      field: 'proforma',
      message: !proforma
        ? 'The inspection proforma has not been started — fill and submit it before submitting the application.'
        : 'The inspection proforma is still in Draft — submit it before submitting the application.',
      proformaStatus: proforma?.status || 'Not started',
    });
  }

  return { ready: errors.length === 0, errors };
}

export async function getScrutinyReadiness(application) {
  const errors = [];
  const openDeficiencies = application.deficiencies?.filter((deficiency) => deficiency.status === 'Open') || [];
  if (openDeficiencies.length) {
    errors.push({ field: 'deficiencies', message: `${openDeficiencies.length} open deficiency(ies) must be resolved` });
  }

  const [documentTypes, documents] = await Promise.all([
    DocumentType.find({ isMandatory: true }).select('_id name requiredForWorkflows requiredForIntake isMandatory').lean(),
    Document.find({ applicationId: application._id }).select('documentTypeId status validationStatus virusScanStatus').lean(),
  ]);
  const verifiedTypeIds = new Set(
    documents
      .filter((document) => document.status === 'Verified' && document.validationStatus === 'Valid' && document.virusScanStatus !== 'Infected')
      .map((document) => String(document.documentTypeId))
  );
  const unverifiedDocuments = documentTypes
    .filter((type) => isRequiredForApplication(type, application))
    .filter((type) => !verifiedTypeIds.has(String(type._id)))
    .map((type) => ({ documentTypeId: type._id, name: type.name }));

  if (unverifiedDocuments.length) {
    errors.push({
      field: 'documents',
      message: `${unverifiedDocuments.length} mandatory document(s) must be verified before inspection`,
      unverifiedDocuments,
    });
  }
  return { ready: errors.length === 0, errors };
}

export async function assertScrutinyReady(application) {
  const readiness = await getScrutinyReadiness(application);
  if (!readiness.ready) throw badRequest('Application scrutiny is incomplete', readiness.errors);
}

export async function syncApplicationStatus(applicationId, expectedStatuses, nextStatus, opts = {}) {
  if (!applicationId) return null;
  const application = await Application.findById(applicationId);
  if (!application) throw badRequest('Inspection applicationId does not reference an existing application');
  if (application.status === nextStatus) return application; // idempotent
  if (!expectedStatuses.includes(application.status)) {
    throw badRequest(`Application must be ${expectedStatuses.join(' or ')} before moving to ${nextStatus}`);
  }
  // Route through the single canonical method (validates edge + role, saves, audits).
  const { application: app } = await transitionApplication({
    application,
    toStatus: nextStatus,
    actorRole: opts.actorRole || opts.user?.role,
    actorId: opts.actorId || opts.user?._id,
    reason: opts.reason,
    metadata: opts.metadata,
  });
  return app;
}
