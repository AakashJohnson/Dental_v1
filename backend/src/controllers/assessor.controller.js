import Application from '../models/Application.js';
import InspectionSession from '../models/InspectionSession.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';
import { badRequest, notFound } from '../utils/ApiError.js';
import { logAudit } from '../services/audit.service.js';
import { transitionApplication } from '../services/application-workflow.service.js';
import { notifyEvent } from '../services/notification.service.js';
import { signDocument } from '../services/esign.service.js';
import { isDualSigned } from '../services/workflow-guards.js';
import { serializeFor } from '../serializers/applicationView.js';
import { STATUS } from '../constants/workflow.js';

async function latestSession(applicationId) {
  return InspectionSession.findOne({ applicationId }).sort({ createdAt: -1 });
}

// GET /api/assessor/:applicationId/report — the Joint Assessment Report draft.
export const getReport = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId).lean();
  if (!application) throw notFound('Application not found');
  const session = await InspectionSession.findOne({ applicationId: application._id })
    .sort({ createdAt: -1 })
    .select('score verdict checklistResult jointAssessment compliance aiReport')
    .lean();
  return ok(res, serializeFor(req.user, application, {
    report: session
      ? {
          score: session.score,
          verdict: session.verdict,
          checklist: session.checklistResult,
          overrides: session.jointAssessment?.overrides || [],
          signatures: session.jointAssessment?.assessorSignoffs || [],
          dualSigned: session.jointAssessment?.dualSigned || false,
          narrative: session.aiReport?.summary,
        }
      : undefined,
  }));
});

// POST /api/assessor/:applicationId/override — a human override requires a reason.
export const recordOverride = asyncHandler(async (req, res) => {
  const { section, item, value, reason } = req.body;
  if (!reason) throw badRequest('reason is mandatory for an override');
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.ASSESSOR_REVIEW) throw badRequest('Overrides can only be recorded during Assessor Review');
  const session = await latestSession(application._id);
  if (!session) throw notFound('No inspection session found for this application');

  const ja = session.jointAssessment ? session.jointAssessment : {};
  ja.overrides = Array.isArray(ja.overrides) ? ja.overrides : [];
  ja.overrides.push({ section, item, value, reason, by: req.user._id, at: new Date() });
  session.jointAssessment = ja;
  session.markModified('jointAssessment');
  await session.save();
  await logAudit(req, { action: 'assessor.override', entityType: 'InspectionSession', entityId: session._id, after: { section, item, value } });
  return ok(res, { overrides: session.jointAssessment.overrides }, 'Override recorded');
});

// POST /api/assessor/:applicationId/sign-report — dual assessor e-signature. Two
// DISTINCT assessors must sign; only then does Assessor Review → EC Review
// (24h finalisation rule recorded).
export const signReport = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.ASSESSOR_REVIEW) throw badRequest('The report can only be signed during Assessor Review');
  const session = await latestSession(application._id);
  if (!session) throw notFound('No inspection session found for this application');
  if (!session.checklistResult) throw badRequest('All report sections must be complete before signing');

  const ja = session.jointAssessment ? session.jointAssessment : { assessorSignoffs: [] };
  const signoffs = Array.isArray(ja.assessorSignoffs) ? ja.assessorSignoffs : [];
  if (signoffs.some((s) => String(s.assessorId) === String(req.user._id))) {
    throw badRequest('You have already signed this assessment');
  }
  const content = { sessionId: String(session._id), score: session.score, verdict: session.verdict, checklist: session.checklistResult };
  const sig = signDocument({ docType: 'Joint Assessment Report', content, signers: [{ id: String(req.user._id), name: req.user.name, role: req.user.role }], prefix: 'JAR' });
  signoffs.push({ assessorId: req.user._id, name: req.user.name, signedAt: new Date(), signature: sig.signatures[0].signature });

  // Two DISTINCT assessors must sign before Assessor Review → EC Review.
  const dualSigned = isDualSigned(signoffs);
  const endRef = session.endedAt || session.updatedAt;
  const signedWithin24h = dualSigned ? (Date.now() - new Date(endRef).getTime()) <= 24 * 60 * 60 * 1000 : null;
  session.jointAssessment = {
    ...ja,
    assessorSignoffs: signoffs,
    dualSigned,
    signedWithin24h,
    verificationId: sig.verificationId,
    sealedAt: dualSigned ? new Date() : undefined,
  };
  session.markModified('jointAssessment');
  await session.save();

  if (dualSigned) {
    // Both assessors have signed (precondition) → move to EC Review via the
    // canonical method (validates the edge + role and persists).
    await transitionApplication({
      application,
      toStatus: STATUS.EC_REVIEW,
      action: 'SUBMIT_TO_EC',
      actorRole: req.user.role,
      actorId: req.user._id,
      reason: 'Joint Assessment Report dual-signed and submitted to EC',
    });
    await notifyEvent(application, {
      type: 'assessor_report_submitted',
      staffRoles: ['committee'],
      staffMessage: 'A dual-signed Joint Assessment Report is on the EC agenda.',
    });
  }

  await logAudit(req, { action: 'assessor.sign-report', entityType: 'InspectionSession', entityId: session._id, after: { signatures: signoffs.length, dualSigned } });
  return ok(res, {
    jointAssessment: session.jointAssessment,
    applicationStatus: application.status,
  }, dualSigned ? 'Report dual-signed — submitted to EC Review' : 'Signature recorded — one more assessor required');
});
