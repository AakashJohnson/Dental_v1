import Application from '../models/Application.js';
import crypto from 'crypto';
import Document from '../models/Document.js';
import Workflow from '../models/Workflow.js';
import College from '../models/College.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok, created } from '../utils/apiResponse.js';
import { badRequest, notFound, forbidden } from '../utils/ApiError.js';
import { nextSequence } from '../services/sequence.service.js';
import { logAudit } from '../services/audit.service.js';
import { transitionApplication, getSubmissionReadiness } from '../services/application-workflow.service.js';
import { assertWorkflowEligibility } from '../services/workflow-eligibility.service.js';
import { runApplicationAiReview } from '../services/ai-application-review.service.js';
import { computeGeoCompliance } from '../services/geo-compliance.service.js';
import { generateApprovalCertificate, generateLoiLetter } from '../services/certificate.service.js';
import { geocodePlace } from '../services/geocode.service.js';
import { computeSla, checkApplicationWindow } from '../services/sla.service.js';
import { computeGuidance } from '../services/guidance.service.js';
import { computeFee } from '../services/fee.service.js';
import { signDocument } from '../services/esign.service.js';
import { notifyEvent } from '../services/notification.service.js';
import { serializeFor, serializeListFor, canSeeFullCollege } from '../serializers/applicationView.js';
import { STATUS, SYSTEM_ONLY_WORKFLOWS } from '../constants/workflow.js';

const STAFF_ROLES = ['admin', 'dci', 'committee', 'govt', 'university', 'inspector', 'assessor', 'observer', 'case_officer', 'scrutiny_officer', 'compliance_officer'];

function canView(user, app) {
  if (STAFF_ROLES.includes(user.role)) return true;
  return String(app.applicantUserId) === String(user._id);
}
function isOwner(user, app) {
  return String(app.applicantUserId) === String(user._id);
}

export const createApplication = asyncHandler(async (req, res) => {
  const { collegeId, workflowKey, purpose, intakeRequested, currentIntake, proposedIntake, academicYear } = req.body;
  if (!workflowKey) throw badRequest('workflowKey is required');
  // WF7 is system-only and can never be created through this endpoint.
  if (SYSTEM_ONLY_WORKFLOWS.includes(workflowKey)) {
    throw forbidden('Compliance Verification (Workflow 7) is created by the system from a deficiency case — it cannot be started manually.');
  }
  const workflow = await Workflow.findOne({ key: workflowKey, isActive: true }).lean();
  if (!workflow) throw badRequest('workflowKey must reference an active workflow');

  let college = null;
  if (collegeId) {
    college = await College.findById(collegeId).lean();
    if (!college) throw badRequest('collegeId does not reference an existing college');
  }

  // Strict workflow eligibility: WF1 = new college only; WF2–6 = registered only.
  assertWorkflowEligibility({ workflowKey, college, isSystem: false });

  const application = await Application.create({
    applicationNo: await nextSequence('APP'),
    applicantUserId: req.user._id,
    collegeId,
    workflowKey,
    purpose,
    intakeRequested,
    currentIntake,
    proposedIntake,
    academicYear: academicYear || String(new Date().getFullYear()),
    status: STATUS.DRAFT,
  });
  await logAudit(req, { action: 'application.create', entityType: 'Application', entityId: application._id });
  return created(res, serializeFor(req.user, application), 'Application draft created');
});

export const listApplications = asyncHandler(async (req, res) => {
  const filter = {};
  if (!STAFF_ROLES.includes(req.user.role)) filter.applicantUserId = req.user._id;
  if (req.query.status) filter.status = req.query.status;
  if (req.query.workflowKey) filter.workflowKey = req.query.workflowKey;
  if (req.query.collegeId) filter.collegeId = req.query.collegeId;

  const items = await Application.find(filter)
    .populate('collegeId', 'name city state district programs intake')
    .sort({ createdAt: -1 })
    .lean();
  return ok(res, serializeListFor(req.user, items));
});

export const getApplication = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id)
    .populate('collegeId', canSeeFullColumnsFor(req.user))
    .lean();
  if (!application) throw notFound('Application not found');
  if (!canView(req.user, application)) throw forbidden();
  let documents;
  if (canSeeFullCollege(req.user, application)) {
    documents = await Document.find({ applicationId: application._id })
      .populate('documentTypeId', 'name clause')
      .populate('familyId', 'family clause')
      .lean();
  }
  return ok(res, serializeFor(req.user, application, { documents, sla: computeSla(application) }));
});

// Owners + full-view roles get the full college record; others get a light projection.
function canSeeFullColumnsFor(user) {
  return ['admin', 'dci', 'govt', 'applicant', 'college', 'consultant', 'university'].includes(user.role)
    ? undefined // full document
    : 'state city district programs intake';
}

// GET /api/applications/:id/summary — a compact, role-aware case summary: the
// role-appropriate application view + current-state workflow guidance + SLA.
export const applicationSummary = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id)
    .populate('collegeId', canSeeFullColumnsFor(req.user))
    .lean();
  if (!application) throw notFound('Application not found');
  if (!canView(req.user, application)) throw forbidden();
  const guidance = computeGuidance(req.user.role, application);
  return ok(res, {
    application: serializeFor(req.user, application, { sla: computeSla(application) }),
    guidance,
  });
});

export const slaStatus = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id).lean();
  if (!application) throw notFound('Application not found');
  if (!canView(req.user, application)) throw forbidden();
  return ok(res, computeSla(application));
});

export const updateApplication = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id);
  if (!application) throw notFound('Application not found');
  if (!isOwner(req.user, application) && req.user.role !== 'admin') throw forbidden();
  if (application.status !== STATUS.DRAFT) throw badRequest('Only draft applications can be edited');
  if (req.body.collegeId && !(await College.exists({ _id: req.body.collegeId }))) throw badRequest('collegeId does not reference an existing college');
  const editable = ['purpose', 'intakeRequested', 'currentIntake', 'proposedIntake', 'academicYear', 'collegeId'];
  editable.forEach((f) => {
    if (req.body[f] !== undefined) application[f] = req.body[f];
  });
  await application.save();
  await logAudit(req, { action: 'application.update', entityType: 'Application', entityId: application._id });
  return ok(res, serializeFor(req.user, application), 'Application updated');
});

export const submitApplication = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id);
  if (!application) throw notFound('Application not found');
  if (!isOwner(req.user, application)) throw forbidden('Only the application owner can submit this application');
  if (application.status !== STATUS.DRAFT) throw badRequest('Application already submitted');
  const readiness = await getSubmissionReadiness(application);
  if (!readiness.ready) throw badRequest('Application is incomplete and cannot be submitted', readiness.errors);
  const win = checkApplicationWindow(application.workflowKey);
  if (win.hasWindow && !win.inWindow && req.user.role !== 'admin') {
    throw badRequest(`Outside the statutory application window (${win.window.label}). An admin may relax this.`, [
      { field: 'window', message: win.window.label },
    ]);
  }
  // Set the submission timestamp first so the SUBMITTED transition persists it.
  application.submittedAt = new Date();
  await transitionApplication({
    application,
    toStatus: STATUS.SUBMITTED,
    action: 'SUBMIT',
    actorRole: req.user.role,
    actorId: req.user._id,
    reason: 'Application submitted by applicant',
  });
  // Government intake forwards a complete package to the Council for scrutiny.
  await transitionApplication({
    application,
    toStatus: STATUS.UNDER_SCRUTINY,
    action: 'FORWARD_TO_COUNCIL',
    actorRole: req.user.role,
    actorId: req.user._id,
    reason: 'Forwarded to the Council for technical scrutiny',
  });
  await logAudit(req, { action: 'application.submit', entityType: 'Application', entityId: application._id, after: { status: application.status } });
  return ok(res, serializeFor(req.user, application), 'Application submitted — forwarded to technical scrutiny');
});

// ── Generic guarded status transition (e.g. Scrutiny pass) ───────────────────
// Drives a single canonical edge through the state-machine service. The service
// validates the edge AND the actor's role (admin/dci are superusers, so a DCI
// operator may drive any legal edge), which is why this route is safe behind
// requireAuth alone — an unauthorised role is rejected inside transitionApplication.
export const updateApplicationStatus = asyncHandler(async (req, res) => {
  const { status, reason } = req.body;
  if (!status) throw badRequest('status is required');
  const application = await Application.findById(req.params.id);
  if (!application) throw notFound('Application not found');
  await transitionApplication({
    application,
    toStatus: status,
    actorRole: req.user.role,
    actorId: req.user._id,
    reason: reason || `Status moved to ${status}`,
  });
  await logAudit(req, { action: 'application.status', entityType: 'Application', entityId: application._id, after: { status: application.status } });
  return ok(res, serializeFor(req.user, application), `Application moved to ${status}`);
});

// ── Under-Scrutiny clarification loop (stays in Under Scrutiny) ──────────────
export const requestClarification = asyncHandler(async (req, res) => {
  const { query, deadline } = req.body;
  if (!query) throw badRequest('query is required');
  const application = await Application.findById(req.params.id);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.UNDER_SCRUTINY) throw badRequest('Clarification can only be requested while Under Scrutiny');
  application.clarification = {
    requested: true,
    query,
    requestedAt: new Date(),
    requestedBy: req.user._id,
    deadline: deadline ? new Date(deadline) : undefined,
  };
  await application.save();
  await notifyEvent(application, {
    type: 'clarification_requested',
    applicantMessage: `The Scrutiny Officer has requested a clarification: ${query}`,
  });
  await logAudit(req, { action: 'application.clarification.request', entityType: 'Application', entityId: application._id });
  return ok(res, serializeFor(req.user, application), 'Clarification requested');
});

export const replyClarification = asyncHandler(async (req, res) => {
  const { reply } = req.body;
  if (!reply) throw badRequest('reply is required');
  const application = await Application.findById(req.params.id);
  if (!application) throw notFound('Application not found');
  if (!isOwner(req.user, application) && req.user.role !== 'admin') throw forbidden();
  if (application.status !== STATUS.UNDER_SCRUTINY || !application.clarification?.requested) {
    throw badRequest('No clarification has been requested on this application');
  }
  application.clarification.reply = reply;
  application.clarification.repliedAt = new Date();
  application.clarification.requested = false;
  await application.save();
  await notifyEvent(application, {
    type: 'clarification_replied',
    staffRoles: ['scrutiny_officer'],
    staffMessage: 'An applicant has replied to a scrutiny clarification.',
  });
  await logAudit(req, { action: 'application.clarification.reply', entityType: 'Application', entityId: application._id });
  return ok(res, serializeFor(req.user, application), 'Clarification reply recorded');
});

export const feeQuote = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id).lean();
  if (!application) throw notFound('Application not found');
  if (!canView(req.user, application)) throw forbidden();
  const quote = await computeFee({
    workflowKey: application.workflowKey,
    intake: application.intakeRequested || application.proposedIntake || 100,
    collegeId: application.collegeId,
  });
  return ok(res, quote);
});

export const submissionReadiness = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id);
  if (!application) throw notFound('Application not found');
  if (!canView(req.user, application)) throw forbidden();
  return ok(res, await getSubmissionReadiness(application));
});

export const geocode = asyncHandler(async (req, res) => {
  const q = req.query.q;
  if (!q || !String(q).trim()) throw badRequest('q (place name) is required');
  const result = await geocodePlace(String(q));
  if (!result) throw notFound('Could not geocode that location');
  return ok(res, result);
});

export const measureDistance = asyncHandler(async (req, res) => {
  const { dentalCollege, medical, ownCampus100BedHospital, hospitalBeds } = req.body || {};
  if (dentalCollege?.lat == null || dentalCollege?.lng == null || medical?.lat == null || medical?.lng == null) {
    throw badRequest('Both dental and medical coordinates (lat/lng) are required');
  }
  const geo = await computeGeoCompliance({
    dentalCollege,
    medical,
    ownCampus100BedHospital,
    hospitalBeds: hospitalBeds != null && hospitalBeds !== '' ? Number(hospitalBeds) : undefined,
  });
  return ok(res, geo);
});

export const generateCertificate = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id).populate('collegeId');
  if (!application) throw notFound('Application not found');
  if (!canView(req.user, application)) throw forbidden();
  if (![STATUS.LETTER_OF_PERMISSION, STATUS.APPROVED].includes(application.status)) {
    throw badRequest('Certificate is available only after the Letter of Permission is issued');
  }
  const college = application.collegeId && typeof application.collegeId === 'object' ? application.collegeId : null;
  const { certificateUrl, certificateHash } = generateApprovalCertificate(application, college);
  const signed = signDocument({
    docType: 'Letter of Permission',
    content: certificateHash,
    signers: [{ id: String(req.user._id), name: req.user.name, role: req.user.role }],
    prefix: 'LOP',
  });
  await logAudit(req, { action: 'application.certificate', entityType: 'Application', entityId: application._id });
  return ok(res, { certificateUrl, certificateHash, esign: signed, verificationId: application.permission?.verificationId || signed.verificationId }, 'Certificate generated');
});

export const generateLoiCertificate = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id).populate('collegeId');
  if (!application) throw notFound('Application not found');
  if (!canView(req.user, application)) throw forbidden();
  if (!application.loi?.issuedAt) throw badRequest('Letter of Intent has not been issued yet');
  const college = application.collegeId && typeof application.collegeId === 'object' ? application.collegeId : null;
  const { loiUrl, loiHash } = generateLoiLetter(application, college);
  const signed = signDocument({
    docType: 'Letter of Intent',
    content: loiHash,
    signers: [{ id: String(req.user._id), name: req.user.name, role: req.user.role }],
    prefix: 'LOI',
  });
  await logAudit(req, { action: 'application.loi-letter', entityType: 'Application', entityId: application._id });
  return ok(res, { loiUrl, loiHash, esign: signed }, 'Letter of Intent generated');
});

// AI completeness screen (cached on aiReview) — NOT a workflow state.
export const runAiReview = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id);
  if (!application) throw notFound('Application not found');
  if (application.status === STATUS.DRAFT) throw badRequest('Application must be submitted before AI review can run');
  const result = await runApplicationAiReview(application);
  application.aiReview = { ...result, reviewedBy: req.user._id };
  application.markModified('aiReview');
  await application.save();
  await logAudit(req, { action: 'application.ai-review', entityType: 'Application', entityId: application._id, after: { status: result.status, score: result.score } });
  return ok(res, { aiReview: application.aiReview, status: application.status }, `AI review ${result.status.toLowerCase()}`);
});

export const saveMedicalAttachment = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id);
  if (!application) throw notFound('Application not found');
  if (!canView(req.user, application)) throw forbidden();

  const b = req.body || {};
  const prev = application.medicalAttachment ? application.medicalAttachment.toObject() : {};
  const attachment = {
    dentalCollege: b.dentalCollege || prev.dentalCollege || {},
    medical: b.medical || prev.medical || {},
    roadDistanceKm: b.roadDistanceKm != null ? Number(b.roadDistanceKm) : prev.roadDistanceKm,
    distanceSource: b.distanceSource || prev.distanceSource || null,
    proofUrl: b.proofUrl ?? prev.proofUrl,
    mouValidTill: b.mouValidTill ?? prev.mouValidTill,
    mouSigned: b.mouSigned ?? prev.mouSigned ?? false,
    hospitalBeds: b.hospitalBeds != null ? Number(b.hospitalBeds) : prev.hospitalBeds,
    ownCampus100BedHospital: b.ownCampus100BedHospital ?? prev.ownCampus100BedHospital ?? false,
  };

  const geo = await computeGeoCompliance(attachment);
  attachment.roadDistanceKm = geo.roadDistanceKm ?? attachment.roadDistanceKm;
  attachment.distanceSource = geo.distanceSource ?? attachment.distanceSource;
  attachment.compliance = geo.compliance;

  application.medicalAttachment = attachment;
  application.markModified('medicalAttachment');
  await application.save();
  await logAudit(req, { action: 'application.medical-attachment', entityType: 'Application', entityId: application._id, after: { status: geo.compliance.status } });
  return ok(res, { medicalAttachment: application.medicalAttachment, googleMapsConfigured: geo.googleMapsConfigured }, 'Medical attachment saved');
});

export const getGeoCompliance = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id).lean();
  if (!application) throw notFound('Application not found');
  if (!canView(req.user, application)) throw forbidden();
  const geo = await computeGeoCompliance(application.medicalAttachment || {});
  return ok(res, geo);
});

export const recordPayment = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.id);
  if (!application) throw notFound('Application not found');
  if (!isOwner(req.user, application) && req.user.role !== 'admin') throw forbidden();
  if (application.status !== STATUS.DRAFT) throw badRequest('Payment can only be recorded for a draft application');

  const quote = await computeFee({ workflowKey: application.workflowKey, intake: application.intakeRequested || application.proposedIntake || 100, collegeId: application.collegeId });
  const { paymentMode, transactionId, receiptUrl } = req.body;
  if (quote.exempt || quote.applicationFeeINR === 0) {
    application.fee = { amount: 0, paymentMode: 'Exempt', transactionId: 'GOVT-EXEMPT', paidAt: new Date(), status: 'Paid' };
    await application.save();
    await logAudit(req, { action: 'application.payment', entityType: 'Application', entityId: application._id, after: { exempt: true } });
    return ok(res, application.fee, 'Government-college fee exemption applied');
  }
  if (!paymentMode || !transactionId) throw badRequest('paymentMode and transactionId are required');
  application.fee = { amount: quote.applicationFeeINR, paymentMode, transactionId, receiptUrl, paidAt: new Date(), status: 'Paid' };
  await application.save();
  await logAudit(req, { action: 'application.payment', entityType: 'Application', entityId: application._id, after: application.fee });
  return ok(res, application.fee, 'Application payment recorded');
});
