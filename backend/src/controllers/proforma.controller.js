import asyncHandler from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';
import { badRequest, forbidden, notFound } from '../utils/ApiError.js';
import InspectionProforma from '../models/InspectionProforma.js';
import Application from '../models/Application.js';
import { PROFORMA_SPEC, computeProformaCompliance } from '../config/proforma-spec.js';
import { nextSequence } from '../services/sequence.service.js';

const STAFF_ROLES = ['admin', 'dci', 'committee', 'govt', 'university', 'inspector', 'assessor', 'observer'];
const OWNER_ROLES = ['applicant', 'college', 'admin'];

function canView(user, application) {
  if (!application) return false;
  if (STAFF_ROLES.includes(user.role)) return true;
  return String(application.applicantUserId) === String(user._id);
}

// GET /api/proforma/spec — the declarative spec that drives the wizard.
export const getSpec = asyncHandler(async (req, res) => ok(res, PROFORMA_SPEC));

// GET /api/proforma/by-application/:applicationId — fetch (or lazily create) the proforma.
export const getByApplication = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId).lean();
  if (!application) throw notFound('Application not found');
  if (!canView(req.user, application)) throw forbidden();

  let proforma = await InspectionProforma.findOne({ applicationId: application._id });
  if (!proforma && OWNER_ROLES.includes(req.user.role)) {
    proforma = await InspectionProforma.create({
      proformaNo: await nextSequence('PRF'),
      applicationId: application._id,
      collegeId: application.collegeId,
      filledBy: req.user._id,
      workflowKey: application.workflowKey,
      intake: application.proposedIntake || application.intakeRequested || 100,
      data: {},
    });
  }
  if (!proforma) throw notFound('Proforma not started');
  return ok(res, proforma);
});

// PATCH /api/proforma/:id/section — upsert one section's data and recompute compliance.
export const saveSection = asyncHandler(async (req, res) => {
  const { sectionKey, values } = req.body || {};
  if (!sectionKey || typeof values !== 'object') throw badRequest('sectionKey and values are required');
  if (!PROFORMA_SPEC.sections.some((s) => s.key === sectionKey)) throw badRequest(`Unknown section: ${sectionKey}`);

  const proforma = await InspectionProforma.findById(req.params.id);
  if (!proforma) throw notFound('Proforma not found');
  const application = await Application.findById(proforma.applicationId).lean();
  if (!canView(req.user, application)) throw forbidden();
  if (!OWNER_ROLES.includes(req.user.role)) throw forbidden('Only the institute can edit the proforma');
  if (proforma.status === 'Verified') throw badRequest('Proforma already verified — cannot edit');

  const data = { ...(proforma.data || {}) };
  data[sectionKey] = { ...(data[sectionKey] || {}), ...values };
  proforma.data = data;
  proforma.compliance = computeProformaCompliance(data, proforma.intake);
  proforma.markModified('data');
  proforma.markModified('compliance');
  await proforma.save();
  return ok(res, proforma, 'Section saved');
});

// POST /api/proforma/:id/submit — lock the proforma for scrutiny.
export const submitProforma = asyncHandler(async (req, res) => {
  const proforma = await InspectionProforma.findById(req.params.id);
  if (!proforma) throw notFound('Proforma not found');
  const application = await Application.findById(proforma.applicationId).lean();
  if (!canView(req.user, application)) throw forbidden();
  if (!OWNER_ROLES.includes(req.user.role)) throw forbidden();

  proforma.compliance = computeProformaCompliance(proforma.data || {}, proforma.intake);
  proforma.status = 'Submitted';
  proforma.submittedAt = new Date();
  proforma.markModified('compliance');
  await proforma.save();
  return ok(res, proforma, 'Proforma submitted');
});

// Build a fully-compliant proforma data object straight from the spec:
// booleans → true, number/area → statutory minimum, enum → an option, table
// cells → required value. Used by the demo auto-fill.
function buildCompliantData(intake) {
  const minOf = (f) => (f.intakeMin ? (f.intakeMin[intake] ?? f.intakeMin[100]) : f.min);
  const reqOf = (r) => (r.req50 != null || r.req100 != null ? (intake <= 50 ? r.req50 : r.req100) : r.required);
  const data = {};
  for (const s of PROFORMA_SPEC.sections) {
    const sd = {};
    for (const f of s.fields || []) {
      if (f.type === 'boolean') sd[f.key] = true;
      else if (f.type === 'number' || f.type === 'area') sd[f.key] = (minOf(f) || 1) + (f.type === 'area' ? 100 : 1);
      else if (f.type === 'enum') sd[f.key] = f.options?.[0] || 'Yes';
      else if (f.type === 'email') sd[f.key] = 'demo@college.example.in';
      else sd[f.key] = `Demo ${f.label}`;
    }
    for (const t of s.tables || []) {
      const td = {};
      for (const r of t.rows || []) td[r.key] = reqOf(r);
      sd[t.key] = td;
    }
    data[s.key] = sd;
  }
  return data;
}

// POST /api/proforma/:id/demo-fill — fill EVERY section with compliant values
// (demo only). Leaves status Draft so the user still clicks "Save & submit".
export const demoFillProforma = asyncHandler(async (req, res) => {
  const proforma = await InspectionProforma.findById(req.params.id);
  if (!proforma) throw notFound('Proforma not found');
  const application = await Application.findById(proforma.applicationId).lean();
  if (!canView(req.user, application)) throw forbidden();
  if (!OWNER_ROLES.includes(req.user.role)) throw forbidden('Only the institute can edit the proforma');
  if (proforma.status === 'Verified') throw badRequest('Proforma already verified — cannot edit');

  const data = buildCompliantData(proforma.intake);
  proforma.data = data;
  proforma.compliance = computeProformaCompliance(data, proforma.intake);
  proforma.markModified('data');
  proforma.markModified('compliance');
  await proforma.save();
  return ok(res, proforma, 'Proforma auto-filled with compliant demo values');
});

// PATCH /api/proforma/:id/verify — DCI/admin verify or reject the proforma.
export const verifyProforma = asyncHandler(async (req, res) => {
  const { status, remarks } = req.body || {};
  if (!['Verified', 'Rejected'].includes(status)) throw badRequest('status must be Verified or Rejected');
  const proforma = await InspectionProforma.findById(req.params.id);
  if (!proforma) throw notFound('Proforma not found');
  proforma.status = status;
  proforma.remarks = remarks;
  proforma.verifiedBy = req.user._id;
  proforma.verifiedAt = new Date();
  await proforma.save();
  return ok(res, proforma, `Proforma ${status.toLowerCase()}`);
});

// GET /api/proforma/:id/compliance — recompute on demand.
export const getCompliance = asyncHandler(async (req, res) => {
  const proforma = await InspectionProforma.findById(req.params.id).lean();
  if (!proforma) throw notFound('Proforma not found');
  return ok(res, computeProformaCompliance(proforma.data || {}, proforma.intake));
});

export default { getSpec, getByApplication, saveSection, submitProforma, demoFillProforma, verifyProforma, getCompliance };
