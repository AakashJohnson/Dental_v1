import Application from '../models/Application.js';
import AIFinding, { OBSERVER_VERDICT } from '../models/AIFinding.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';
import { badRequest, notFound } from '../utils/ApiError.js';
import { logAudit } from '../services/audit.service.js';
import { transitionApplication } from '../services/application-workflow.service.js';
import { allFindingsDispositioned, pendingFindings } from '../services/workflow-guards.js';
import { notifyEvent } from '../services/notification.service.js';
import { serializeFor } from '../serializers/applicationView.js';
import { STATUS } from '../constants/workflow.js';

// GET /api/observer/:applicationId/findings — the observer's verification queue.
export const listFindings = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId).lean();
  if (!application) throw notFound('Application not found');
  const findings = await AIFinding.find({ applicationId: application._id }).sort({ createdAt: 1 }).lean();
  return ok(res, serializeFor(req.user, application, { findings }));
});

// POST /api/observer/:applicationId/verify-finding — disposition a single finding.
export const verifyFinding = asyncHandler(async (req, res) => {
  const { findingId, verdict, exceptionReason, notes } = req.body;
  if (!findingId) throw badRequest('findingId is required');
  if (!OBSERVER_VERDICT.includes(verdict)) throw badRequest(`verdict must be one of: ${OBSERVER_VERDICT.join(', ')}`);
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.AI_OBSERVER) throw badRequest('Findings can only be verified during AI + Observer');

  const finding = await AIFinding.findOne({ _id: findingId, applicationId: application._id });
  if (!finding) throw notFound('Finding not found on this application');

  // A flagged / overridden finding requires a reason; a quarantined (integrity)
  // finding cannot simply be accepted — it must be flagged for recapture.
  if ((verdict === 'FLAGGED' || verdict === 'OVERRIDDEN') && !exceptionReason) {
    throw badRequest('exceptionReason is required when a finding is flagged or overridden');
  }
  if (finding.quarantined && verdict === 'ACCEPTED') {
    throw badRequest('A quarantined (integrity-failed) finding cannot be accepted — flag it for recapture or add an exception note');
  }

  finding.observerVerdict = verdict;
  finding.status = verdict; // ACCEPTED | FLAGGED | OVERRIDDEN
  finding.exceptionReason = exceptionReason;
  finding.notes = notes;
  finding.verifiedBy = req.user._id;
  finding.verifiedAt = new Date();
  await finding.save();
  await logAudit(req, { action: 'observer.verify-finding', entityType: 'AIFinding', entityId: finding._id, after: { verdict } });
  return ok(res, { findingId: finding._id, status: finding.status }, 'Finding dispositioned');
});

// POST /api/observer/:applicationId/signoff — Observer sign-off. Blocked until
// EVERY finding has been dispositioned (FR-AI-11) → AI + Observer → Assessor Review.
export const signoff = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.AI_OBSERVER) throw badRequest('Observer sign-off is only valid during AI + Observer');

  // Observer sign-off is blocked until EVERY finding is dispositioned (FR-AI-11).
  const findings = await AIFinding.find({ applicationId: application._id }).select('status').lean();
  if (findings.length === 0) throw badRequest('No AI findings exist to verify — run AI analysis first');
  if (!allFindingsDispositioned(findings)) {
    const pending = pendingFindings(findings).length;
    throw badRequest(`${pending} AI finding(s) still need observer disposition before sign-off`, [
      { field: 'findings', message: 'Every finding must be accepted, flagged, or overridden first' },
    ]);
  }

  // Precondition asserted above (all findings dispositioned); the canonical
  // method then validates the edge + role and persists the transition.
  await transitionApplication({
    application,
    toStatus: STATUS.ASSESSOR_REVIEW,
    action: 'OBSERVER_SIGNOFF',
    actorRole: req.user.role,
    actorId: req.user._id,
    reason: 'Observer verification complete — all findings dispositioned',
  });
  await notifyEvent(application, {
    type: 'observer_verification_complete',
    staffRoles: ['assessor'],
    staffMessage: 'Observer verification is complete — assemble and co-sign the Joint Assessment Report.',
  });
  await logAudit(req, { action: 'observer.signoff', entityType: 'Application', entityId: application._id });
  return ok(res, serializeFor(req.user, application), 'Observer verification signed off');
});
