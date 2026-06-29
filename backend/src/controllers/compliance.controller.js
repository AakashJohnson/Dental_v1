import Application from '../models/Application.js';
import Document from '../models/Document.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok, created } from '../utils/apiResponse.js';
import { badRequest, notFound, forbidden } from '../utils/ApiError.js';
import { logAudit } from '../services/audit.service.js';
import { transitionApplication, applyAuthorizedReopen } from '../services/application-workflow.service.js';
import { notifyEvent } from '../services/notification.service.js';
import { computeSla } from '../services/sla.service.js';
import { serializeFor } from '../serializers/applicationView.js';
import { ComplianceOfficerView } from '../serializers/applicationView.js';
import { STATUS } from '../constants/workflow.js';

function isOwner(user, app) {
  return String(app.applicantUserId) === String(user._id);
}

// POST /api/deficiency/:applicationId/issue — explicit deficiency line (in addition
// to engine-generated ones). Allowed during EC Review (the EC decision spawns the
// Deficiency state) — used to add/adjust lines while in EC Review.
export const issueDeficiency = asyncHandler(async (req, res) => {
  const { code, clause, description, severity, required, available } = req.body;
  if (!description) throw badRequest('description is required');
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (![STATUS.EC_REVIEW, STATUS.DEFICIENCY].includes(application.status)) {
    throw badRequest('Deficiencies can only be issued during EC Review or while in the Deficiency state');
  }
  application.deficiencies.push({
    code,
    clause,
    description,
    severity: ['minor', 'major', 'gross', 'integrity'].includes(severity) ? severity : 'major',
    required,
    available,
    round: (application.complianceRound || 0) + 1,
    raisedBy: req.user._id,
  });
  await application.save();
  await logAudit(req, { action: 'deficiency.issue', entityType: 'Application', entityId: application._id });
  return created(res, serializeFor(req.user, application), 'Deficiency issued');
});

// POST /api/deficiency/:applicationId/reopen-window — reopen the compliance window
// for a rejected / adverse case. Only an authorized DCI Admin / Government Authority
// may do this, and the reason is logged (brief §9).
export const reopenWindow = asyncHandler(async (req, res) => {
  const { reason, deadline } = req.body;
  if (!reason) throw badRequest('reason is required to reopen a compliance window');
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (![STATUS.REJECTED, STATUS.WITHDRAWN, STATUS.STOPPED, STATUS.DEFICIENCY].includes(application.status)) {
    throw badRequest('Only a rejected / adverse / deficiency case can have its compliance window reopened');
  }
  // Terminal → Deficiency is an off-graph authorized administrative reopen; route
  // it through the workflow engine so it is recorded in history + audit uniformly
  // (no controller mutates application.status directly).
  applyAuthorizedReopen(application, { user: req.user, reason });
  application.clarification = {
    ...(application.clarification || {}),
    deadline: deadline ? new Date(deadline) : undefined,
  };
  // Re-open previously closed deficiencies for a fresh round.
  application.deficiencies.forEach((d) => {
    if (['Resolved'].includes(d.status)) return;
    d.status = 'Outstanding';
  });
  await application.save();
  await notifyEvent(application, {
    type: 'compliance_window_reopened',
    applicantMessage: 'Your compliance window has been reopened. Please submit compliance against the outstanding deficiencies.',
    staffRoles: ['compliance_officer'],
    staffMessage: 'A compliance window has been reopened on a previously closed case.',
  });
  await logAudit(req, { action: 'deficiency.reopen', entityType: 'Application', entityId: application._id, after: { reason } });
  return ok(res, serializeFor(req.user, application), 'Compliance window reopened');
});

// GET /api/compliance/:applicationId — compliance officer view of the case.
export const getCompliance = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId).lean();
  if (!application) throw notFound('Application not found');
  return ok(res, ComplianceOfficerView(application, { sla: computeSla(application) }));
});

// POST /api/compliance/:applicationId/submit — applicant submits per-line responses.
// The applicant may ONLY edit deficiency replies, never the locked application.
export const submitCompliance = asyncHandler(async (req, res) => {
  const { responses } = req.body; // [{ deficiencyId, reply, evidenceDocId }]
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (!isOwner(req.user, application) && req.user.role !== 'admin') throw forbidden();
  if (application.status !== STATUS.DEFICIENCY) throw badRequest('Compliance can only be submitted while in the Deficiency state');

  // Apply per-line responses.
  if (Array.isArray(responses)) {
    for (const r of responses) {
      const def = application.deficiencies.id(r.deficiencyId);
      if (!def) continue;
      if (r.evidenceDocId && !(await Document.exists({ _id: r.evidenceDocId, applicationId: application._id }))) {
        throw badRequest('evidenceDocId does not reference a document on this application');
      }
      def.response = { reply: r.reply, evidenceDocId: r.evidenceDocId, submittedBy: req.user._id, submittedAt: new Date() };
      if (['Open', 'Outstanding'].includes(def.status)) def.status = 'Responded';
    }
  }

  const open = application.deficiencies.filter((d) => ['Open', 'Outstanding'].includes(d.status));
  const unanswered = open.filter((d) => !d.response || (!d.response.reply && !d.response.evidenceDocId));
  if (unanswered.length) {
    throw badRequest(`${unanswered.length} deficiency(ies) still need a per-line response`, [
      { field: 'deficiencies', message: 'Every open/outstanding deficiency needs a reply and/or evidence' },
    ]);
  }
  await application.save();
  await notifyEvent(application, {
    type: 'compliance_submitted',
    staffRoles: ['compliance_officer'],
    staffMessage: 'An applicant has submitted compliance responses for validation.',
  });
  await logAudit(req, { action: 'compliance.submit', entityType: 'Application', entityId: application._id });
  return ok(res, serializeFor(req.user, application), 'Compliance submitted — awaiting compliance officer validation');
});

// POST /api/compliance/:applicationId/validate — compliance officer validates each
// line (resolved / outstanding) and returns the resolved-vs-outstanding delta.
export const validateCompliance = asyncHandler(async (req, res) => {
  const { decisions } = req.body; // [{ deficiencyId, resolved, observation }]
  if (!Array.isArray(decisions) || !decisions.length) throw badRequest('decisions[] is required');
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.DEFICIENCY) throw badRequest('Validation is only valid while in the Deficiency state');

  const byId = new Map(decisions.map((d) => [String(d.deficiencyId), d]));
  const resolved = [];
  const outstanding = [];
  for (const def of application.deficiencies) {
    if (def.status === 'Resolved') continue;
    const decision = byId.get(String(def._id));
    if (!decision) { outstanding.push(def); continue; }
    def.response = def.response || {};
    def.response.verifiedResolved = !!decision.resolved;
    def.response.observation = decision.observation;
    if (decision.resolved) {
      def.status = 'Resolved';
      def.resolvedAt = new Date();
      resolved.push(def);
    } else {
      def.status = 'Outstanding';
      outstanding.push(def);
    }
  }
  await application.save();
  await logAudit(req, {
    action: 'compliance.validate',
    entityType: 'Application',
    entityId: application._id,
    after: { resolved: resolved.length, outstanding: outstanding.length },
  });
  return ok(res, {
    application: serializeFor(req.user, application),
    delta: {
      round: application.complianceRound,
      resolved: resolved.map((d) => ({ id: d._id, description: d.description })),
      outstanding: outstanding.map((d) => ({ id: d._id, description: d.description, severity: d.severity })),
    },
  }, 'Compliance validated');
});

// POST /api/compliance/:applicationId/trigger-reverification — create the WF7
// re-verification case linked to the source application and re-enter Inspection
// Scheduled to re-check only outstanding / previously deficient items.
export const triggerReverification = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.DEFICIENCY) throw badRequest('Re-verification can only be triggered from the Deficiency state');

  application.complianceRound = (application.complianceRound || 0) + 1;
  // Deficiency → Inspection Scheduled (WF7 re-verification re-entry, doc 03 §6).
  await transitionApplication({
    application,
    toStatus: STATUS.INSPECTION_SCHEDULED,
    action: 'TRIGGER_REVERIFICATION',
    actorRole: req.user.role,
    actorId: req.user._id,
    reason: `Compliance validated — re-verification round ${application.complianceRound}`,
    metadata: { reverification: true, workflow: 'WORKFLOW_7_COMPLIANCE_VERIFICATION' },
  });
  await notifyEvent(application, {
    type: 'reverification_triggered',
    applicantMessage: 'A re-verification inspection has been scheduled for the outstanding items.',
    staffRoles: ['case_officer'],
    staffMessage: 'A compliance re-verification requires team scheduling.',
  });
  await logAudit(req, { action: 'compliance.reverify', entityType: 'Application', entityId: application._id });
  return ok(res, serializeFor(req.user, application), 'Re-verification triggered — re-entered Inspection Scheduled');
});

// C9 — Compliance Officer's WF7 backlog: cases currently in the Deficiency state.
export const complianceBacklog = asyncHandler(async (req, res) => {
  const items = await Application.find({ status: STATUS.DEFICIENCY })
    .select('applicationNo collegeId workflowKey status complianceRound deficiencies clarification stateHistory updatedAt sourceApplicationId')
    .sort({ updatedAt: 1 })
    .lean();
  const withSla = items.map((a) => {
    const open = (a.deficiencies || []).filter((d) => ['Open', 'Responded', 'Outstanding'].includes(d.status));
    return { ...ComplianceOfficerView(a, { sla: computeSla(a) }), openDeficiencies: open.length };
  });
  return ok(res, withSla);
});
