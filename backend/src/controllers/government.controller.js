import Application from '../models/Application.js';
import College from '../models/College.js';
import crypto from 'crypto';
import asyncHandler from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';
import { badRequest, notFound, forbidden } from '../utils/ApiError.js';
import { logAudit } from '../services/audit.service.js';
import { transitionApplication } from '../services/application-workflow.service.js';
import { notifyEvent } from '../services/notification.service.js';
import { serializeFor } from '../serializers/applicationView.js';
import { computeFee } from '../services/fee.service.js';
import { requiredBankGuaranteeLakh, validateBankGuarantee } from '../services/bankGuarantee.service.js';
import { STATUS, GOVT_DECISIONS, GOVT_DECISION_ACTION } from '../constants/workflow.js';

// Required performance bank guarantee (₹ Lakh) for a case: prefer the FeeSchedule
// master, fall back to the doc 03 §4 headline amounts (DB-free).
async function resolveRequiredGuaranteeLakh(application) {
  const intake = application.intakeRequested || application.proposedIntake || 100;
  const quote = await computeFee({ workflowKey: application.workflowKey, intake, collegeId: application.collegeId });
  return quote.bankGuaranteeLakh || requiredBankGuaranteeLakh(application);
}

// POST /api/government/:applicationId/decision — the Central Government acts on
// the EC recommendation (ISSUE_LOI | REJECT | WITHDRAW | STOP_ADMISSIONS).
export const recordDecision = asyncHandler(async (req, res) => {
  const { decision, remarks } = req.body;
  if (!GOVT_DECISION_ACTION[decision]) {
    throw badRequest(`decision must be one of: ${Object.keys(GOVT_DECISION_ACTION).join(', ')}`);
  }
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.GOVERNMENT_DECISION) throw badRequest('A government decision can only be recorded at Government Decision');

  const next = GOVT_DECISION_ACTION[decision];

  if (decision === GOVT_DECISIONS.ISSUE_LOI) {
    if (!['Recommended', 'Conditional'].includes(application.decision?.recommendation)) {
      throw badRequest('A Recommended or Conditional EC recommendation is required before issuing a Letter of Intent');
    }
    const required = await resolveRequiredGuaranteeLakh(application);
    application.loi = {
      ...(application.loi || {}),
      issuedAt: new Date(),
      issuedBy: req.user._id,
      remarks,
      conditions: req.body.conditions,
      // Stamp the guarantee the applicant must furnish to accept the LOI (doc 03 §2.10).
      requiredBankGuaranteeLakh: required,
      bankGuaranteeLakh: req.body.bankGuaranteeLakh,
    };
  }

  if (decision === GOVT_DECISIONS.WITHDRAW || decision === GOVT_DECISIONS.STOP_ADMISSIONS) {
    application.adverse = {
      action: decision === GOVT_DECISIONS.WITHDRAW ? 'Withdrawal of Recognition' : 'Stoppage of Admissions',
      orderedBy: req.user._id,
      orderedAt: new Date(),
      hearing: { offered: true, heldAt: new Date(), remarks: remarks || 'Hearing concluded.' },
    };
  }

  await transitionApplication({
    application,
    toStatus: next,
    action: decision,
    actorRole: req.user.role,
    actorId: req.user._id,
    reason: `Government decision: ${decision}`,
    metadata: { decision },
  });

  // Only AFTER the Application transition succeeds: reflect an adverse withdrawal
  // on the College profile (College status is a side effect, not the workflow).
  if (decision === GOVT_DECISIONS.WITHDRAW && application.collegeId) {
    await College.findByIdAndUpdate(application.collegeId, { status: 'Deficient' });
  }

  await logAudit(req, { action: 'government.decision', entityType: 'Application', entityId: application._id, after: { decision, status: application.status } });
  return ok(res, serializeFor(req.user, application), `Government decision recorded: ${decision}`);
});

// POST /api/government/:applicationId/loi — applicant accepts conditions + furnishes
// the performance bank guarantee, then the Government issues the LOP.
export const acceptLoi = asyncHandler(async (req, res) => {
  const { bankGuaranteeLakh, bankGuaranteeRef, bankGuaranteeValidTill } = req.body;
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  // Only the application owner (or admin) may accept the LOI / furnish the guarantee.
  if (String(application.applicantUserId) !== String(req.user._id) && req.user.role !== 'admin') {
    throw forbidden('Only the application owner can accept the Letter of Intent for this case');
  }
  if (application.status !== STATUS.LETTER_OF_INTENT) throw badRequest('A Letter of Intent must be issued before it can be accepted');
  if (!bankGuaranteeRef || !bankGuaranteeLakh) {
    await notifyEvent(application, {
      type: 'bank_guarantee_pending',
      applicantMessage: 'Your Letter of Intent is awaiting acceptance and a valid performance bank guarantee.',
    });
    throw badRequest('bankGuaranteeLakh and bankGuaranteeRef are required to accept the Letter of Intent');
  }

  // Validate the furnished guarantee against the required amount + validity (doc 03 §2.10).
  const requiredLakh = application.loi?.requiredBankGuaranteeLakh ?? (await resolveRequiredGuaranteeLakh(application));
  const check = validateBankGuarantee({ requiredLakh, furnishedLakh: bankGuaranteeLakh, validTill: bankGuaranteeValidTill });
  if (!check.ok) {
    await notifyEvent(application, {
      type: 'bank_guarantee_pending',
      applicantMessage: `Your performance bank guarantee does not meet the requirement (₹${requiredLakh} Lakh). Please furnish a valid guarantee to accept the Letter of Intent.`,
    });
    throw badRequest('The furnished bank guarantee is invalid', check.errors);
  }

  application.loi = {
    ...(application.loi || {}),
    accepted: true,
    acceptedAt: new Date(),
    bankGuaranteeLakh: Number(bankGuaranteeLakh),
    bankGuaranteeRef,
    bankGuaranteeValidTill: bankGuaranteeValidTill ? new Date(bankGuaranteeValidTill) : undefined,
    bankGuaranteeVerified: true,
  };
  await application.save();
  await logAudit(req, { action: 'government.loi-accept', entityType: 'Application', entityId: application._id });
  return ok(res, serializeFor(req.user, application), 'Letter of Intent accepted — bank guarantee recorded. The Government may now issue the Letter of Permission.');
});

// POST /api/government/:applicationId/lop — issue the Letter of Permission /
// Recognition, then move to APPROVED.
export const issueLop = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.LETTER_OF_INTENT) throw badRequest('The Letter of Permission can only be issued after the Letter of Intent');
  if (!application.loi?.accepted || !application.loi?.bankGuaranteeVerified) {
    throw badRequest('The applicant must accept the LOI and furnish a verified bank guarantee before the LOP is issued');
  }
  if (!req.body.validTill) throw badRequest('validTill is required');

  const grantedSeats = req.body.grantedSeats
    ?? application.decision?.restrainedToSeats
    ?? application.proposedIntake
    ?? application.intakeRequested;
  application.permission = {
    issuedAt: new Date(),
    issuedBy: req.user._id,
    validTill: req.body.validTill,
    remarks: req.body.remarks,
    grantedSeats,
    verificationId: `LOP-${crypto.randomBytes(4).toString('hex').toUpperCase()}`,
  };
  await transitionApplication({
    application,
    toStatus: STATUS.LETTER_OF_PERMISSION,
    action: 'ISSUE_LOP',
    actorRole: req.user.role,
    actorId: req.user._id,
    reason: 'Letter of Permission issued',
    metadata: { grantedSeats },
  });
  // LOP issued → APPROVED (terminal success) — canonical order, never EC/Govt → APPROVED directly.
  await transitionApplication({
    application,
    toStatus: STATUS.APPROVED,
    action: 'RECORD_APPROVAL',
    actorRole: req.user.role,
    actorId: req.user._id,
    reason: 'Approval order recorded',
  });
  // Only AFTER the Application reaches APPROVED: update the College profile.
  if (application.collegeId && grantedSeats) {
    await College.findByIdAndUpdate(application.collegeId, { status: 'Recognised', intake: grantedSeats });
  }
  await logAudit(req, { action: 'government.lop', entityType: 'Application', entityId: application._id });
  return ok(res, serializeFor(req.user, application), 'Letter of Permission issued — application approved');
});
