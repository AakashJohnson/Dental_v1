import Application from '../models/Application.js';
import InspectionSession from '../models/InspectionSession.js';
import InspectionEvidence from '../models/InspectionEvidence.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';
import { badRequest, notFound } from '../utils/ApiError.js';
import { logAudit } from '../services/audit.service.js';
import { transitionApplication } from '../services/application-workflow.service.js';
import { notifyEvent } from '../services/notification.service.js';
import { serializeFor } from '../serializers/applicationView.js';
import { ECReviewView } from '../serializers/applicationView.js';
import { STATUS, EC_DECISIONS, EC_DECISION_VALUES, EC_DECISION_ACTION } from '../constants/workflow.js';
import { assertAction } from '../middleware/roles.js';
import { ACTIONS } from '../constants/permissions.js';

// GET /api/ec/:applicationId/review — EC sees ONLY: deficiency list + risk score
// + evidence links + assessor report summary + decision vocabulary.
export const getReview = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId).lean();
  if (!application) throw notFound('Application not found');

  const session = await InspectionSession.findOne({ applicationId: application._id })
    .sort({ createdAt: -1 })
    .select('score verdict compliance aiReport jointAssessment')
    .lean();
  const evidence = await InspectionEvidence.find({ applicationId: application._id })
    .select('type fileUrl section sha256')
    .lean();

  const view = ECReviewView(application, {
    reportSummary: session
      ? {
          score: session.score,
          verdict: session.verdict,
          riskScore: session.compliance?.riskScore,
          severityBand: session.compliance?.severityBand,
          suggestedOutcome: session.compliance?.suggestedOutcome,
          narrative: session.aiReport?.summary,
          dualSigned: session.jointAssessment?.dualSigned,
        }
      : undefined,
    evidenceLinks: evidence.map((e) => ({ type: e.type, fileUrl: e.fileUrl, sha256: e.sha256 })),
  });
  return ok(res, { ...view, decisionVocabulary: EC_DECISION_VALUES });
});

// POST /api/ec/:applicationId/decision — record an EC decision (vocabulary only).
export const recordDecision = asyncHandler(async (req, res) => {
  const { decision, rationale, restrainedToSeats, undertakingText, members } = req.body;
  if (!EC_DECISION_VALUES.includes(decision)) {
    throw badRequest(`decision must be one of: ${EC_DECISION_VALUES.join(', ')}`);
  }
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.EC_REVIEW) throw badRequest('A decision can only be recorded during EC Review');

  // ACTION-PERMISSION gate (separate from data visibility): only EC_MEMBER may
  // record an EC decision. A DCI admin reaches this endpoint for OVERSIGHT but
  // is rejected here unless they pass an explicit, reasoned admin override.
  const viaOverride = assertAction(req, ACTIONS.EC_DECISION_RECORD, application);

  const action = EC_DECISION_ACTION[decision];

  if (action.restrainsCapacity) {
    const seats = Number(restrainedToSeats);
    if (!seats || seats <= 0) throw badRequest('restrainedToSeats is required for a partial-approval / restrain-capacity decision');
  }

  // Pull the latest engine risk read + deficiency list from the analysed session.
  const session = await InspectionSession.findOne({ applicationId: application._id, 'compliance.severityBand': { $ne: null } })
    .sort({ createdAt: -1 })
    .select('compliance')
    .lean();

  application.decision = {
    ...(application.decision || {}),
    outcome: decision,
    recommendation: action.recommendation,
    rationale,
    remarks: rationale,
    restrainedToSeats: action.restrainsCapacity ? Number(restrainedToSeats) : application.decision?.restrainedToSeats,
    decidedBy: req.user._id,
    decidedAt: new Date(),
    members: Array.isArray(members) && members.length ? members : [req.user._id],
    riskScore: session?.compliance?.riskScore ?? application.decision?.riskScore,
    severityBand: session?.compliance?.severityBand ?? application.decision?.severityBand,
  };

  if (action.requiresUndertaking) {
    application.undertaking = {
      required: true,
      text: undertakingText || 'Undertaking by the Principal to rectify minor deficiencies within the permitted period.',
    };
  }

  if (action.adverse) {
    application.adverse = {
      ...(application.adverse || {}),
      hearing: { offered: true, remarks: 'Hearing offered before the adverse order takes effect.' },
    };
  }

  // ASK_COMPLIANCE / NOT_GRANTED → carry engine deficiencies onto the case as
  // per-line items the applicant must answer (spawns the Deficiency / WF7 loop).
  if (action.spawnsComplianceWorkflow) {
    const round = (application.complianceRound || 0) + 1;
    for (const d of session?.compliance?.deficiencies || []) {
      application.deficiencies.push({
        clause: d.clause,
        description: d.label,
        severity: ['minor', 'major', 'gross', 'integrity'].includes(d.severity) ? d.severity : 'major',
        required: d.required,
        available: d.available,
        round,
        raisedBy: req.user._id,
      });
    }
  }

  // EC NEVER moves the case to APPROVED. The decision maps only to DEFICIENCY
  // (ask-compliance / not-granted) or GOVERNMENT_DECISION (approve-class /
  // adverse) via the canonical edge map — enforced by transitionApplication.
  await transitionApplication({
    application,
    toStatus: action.next,
    action: decision,
    actorRole: req.user.role,
    actorId: req.user._id,
    reason: `EC decision: ${decision}`,
    metadata: { decision, rationale },
  });

  if (action.spawnsComplianceWorkflow) {
    await notifyEvent(application, {
      type: 'deficiency_issued',
      applicantMessage: 'A Deficiency Letter has been issued by the Expert Committee. Submit your compliance within the window.',
      staffRoles: ['compliance_officer'],
      staffMessage: 'A new deficiency case has been added to the compliance backlog.',
    });
  }

  await logAudit(req, {
    action: viaOverride ? 'ec.decision.admin-override' : 'ec.decision',
    entityType: 'Application',
    entityId: application._id,
    after: { decision, recommendation: action.recommendation, status: application.status, adminOverride: viaOverride || undefined, overrideReason: viaOverride ? req.body?.overrideReason : undefined },
  });
  return ok(res, serializeFor(req.user, application), `EC decision recorded: ${decision}`);
});

export { EC_DECISIONS };
