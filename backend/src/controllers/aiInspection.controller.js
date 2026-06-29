import Application from '../models/Application.js';
import AIFinding from '../models/AIFinding.js';
import InspectionSession from '../models/InspectionSession.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok, created } from '../utils/apiResponse.js';
import { badRequest, notFound } from '../utils/ApiError.js';
import { logAudit } from '../services/audit.service.js';
import { transitionApplication } from '../services/application-workflow.service.js';
import { notifyEvent } from '../services/notification.service.js';
import { buildFindingsFromSession, ingestFindings } from '../services/ai-findings.service.js';
import { serializeFor } from '../serializers/applicationView.js';
import { STATUS } from '../constants/workflow.js';

// POST /api/ai-inspection/:applicationId/findings
// The DantaDrishti AI Inspection stage records its findings for an application
// (doc 03 §2.5 → §2.6: "AI findings produced" → AI + Observer). Findings may be
// posted explicitly in the body, or derived from the latest analysed session.
// Every finding lands PENDING_OBSERVER_REVIEW and the case moves AI Inspection →
// AI + Observer so the Observer can verify each one (machine stage never auto-passes).
export const recordFindings = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.AI_INSPECTION) {
    throw badRequest('AI findings can only be recorded while the application is in AI Inspection');
  }

  let count = 0;
  if (Array.isArray(req.body.findings) && req.body.findings.length) {
    count = await ingestFindings(application, req.body.findings, { sessionId: req.body.sessionId });
  } else {
    const session = await InspectionSession.findOne({ applicationId: application._id })
      .sort({ createdAt: -1 })
      .select('checklistResult compliance verdict')
      .lean();
    if (!session) {
      throw badRequest('No analysed inspection session found — run AI analysis or post a findings[] array');
    }
    count = await buildFindingsFromSession(application, session);
  }

  await transitionApplication({
    application,
    toStatus: STATUS.AI_OBSERVER,
    action: 'AI_FINDINGS_READY',
    actorRole: req.user.role,
    actorId: req.user._id,
    reason: `AI findings recorded (${count}) — observer verification`,
  });
  await notifyEvent(application, {
    type: 'ai_findings_ready',
    staffRoles: ['observer'],
    staffMessage: 'AI findings are ready for your verification.',
  });
  await logAudit(req, {
    action: 'ai-inspection.findings',
    entityType: 'Application',
    entityId: application._id,
    after: { findings: count, status: application.status },
  });
  return created(res, serializeFor(req.user, application), `${count} AI finding(s) recorded — moved to AI + Observer`);
});

// GET /api/ai-inspection/:applicationId/findings — the produced AI findings.
export const listFindings = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId).lean();
  if (!application) throw notFound('Application not found');
  const findings = await AIFinding.find({ applicationId: application._id }).sort({ createdAt: 1 }).lean();
  return ok(res, { applicationId: application._id, status: application.status, findings });
});
