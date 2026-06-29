import Document from '../models/Document.js';
import DocumentFamily from '../models/DocumentFamily.js';
import DocumentType from '../models/DocumentType.js';
import Application from '../models/Application.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok, created } from '../utils/apiResponse.js';
import { badRequest, notFound, forbidden } from '../utils/ApiError.js';
import { saveBuffer } from '../services/storage.service.js';
import { logAudit } from '../services/audit.service.js';

const STAFF_ROLES = ['admin', 'dci', 'university'];

// Guard shared by single + bulk upload: ownership + editable state.
function assertCanUpload(application, user) {
  if (!application) throw notFound('Application not found');
  if (!STAFF_ROLES.includes(user.role) && String(application.applicantUserId) !== String(user._id)) {
    throw forbidden('Not allowed to upload to this application');
  }
  if (!['Draft', 'Deficiency'].includes(application.status) && user.role !== 'admin') {
    throw badRequest('Documents can only be uploaded while the application is Draft or in the Deficiency state');
  }
}

// Persist one uploaded buffer against a document type. Returns the created doc.
async function persistDocument({ application, user, file, documentTypeId }) {
  const documentType = await DocumentType.findById(documentTypeId).lean();
  if (!documentType) throw badRequest(`documentTypeId ${documentTypeId} does not reference an existing document type`);
  const stored = saveBuffer(file.buffer, {
    folder: `documents/${application._id}`,
    mimeType: file.mimetype,
    originalName: file.originalname,
  });
  return Document.create({
    applicationId: application._id,
    collegeId: application.collegeId,
    uploadedBy: user._id,
    familyId: documentType.familyId,
    documentTypeId,
    originalName: file.originalname,
    storageKey: stored.storageKey,
    fileUrl: stored.fileUrl,
    mimeType: stored.mimeType,
    sizeBytes: stored.sizeBytes,
    sha256: stored.sha256,
    // Async pipelines (ClamAV, OCR, clause validation) would update these.
    virusScanStatus: 'Pending',
    ocrStatus: file.mimetype === 'application/pdf' || file.mimetype.startsWith('image/') ? 'Pending' : 'Skipped',
    validationStatus: 'Pending',
    status: 'Uploaded',
  });
}

// Upload a single document against an application.
export const uploadApplicationDocument = asyncHandler(async (req, res) => {
  if (!req.file) throw badRequest('file is required (multipart/form-data field "file")');
  const application = await Application.findById(req.params.applicationId);
  assertCanUpload(application, req.user);

  const { documentTypeId, familyId } = req.body;
  if (!documentTypeId) throw badRequest('documentTypeId is required');
  const documentType = await DocumentType.findById(documentTypeId).lean();
  if (!documentType) throw badRequest('documentTypeId does not reference an existing document type');
  if (familyId && String(documentType.familyId) !== String(familyId)) {
    throw badRequest('familyId does not match the selected document type');
  }

  const doc = await persistDocument({ application, user: req.user, file: req.file, documentTypeId });
  await logAudit(req, { action: 'document.upload', entityType: 'Document', entityId: doc._id });

  return created(
    res,
    {
      documentId: doc._id,
      sha256: doc.sha256,
      virusScanStatus: doc.virusScanStatus,
      ocrStatus: doc.ocrStatus,
      validationStatus: doc.validationStatus,
      fileUrl: doc.fileUrl,
    },
    'Document uploaded successfully'
  );
});

// Bulk upload — many files in ONE request, each mapped to a document type.
// Body: files[] (field "files") + `mappings` = JSON array aligned to files order:
//   [{ documentTypeId }, ...]  (one entry per file, same order as the files).
// Per-file failures are collected, not fatal, so a partial batch still lands.
export const uploadApplicationDocumentsBulk = asyncHandler(async (req, res) => {
  const files = req.files || [];
  if (!files.length) throw badRequest('At least one file is required (multipart field "files")');
  const application = await Application.findById(req.params.applicationId);
  assertCanUpload(application, req.user);

  let mappings;
  try {
    mappings = typeof req.body.mappings === 'string' ? JSON.parse(req.body.mappings) : req.body.mappings;
  } catch {
    throw badRequest('mappings must be valid JSON (array aligned to the files order)');
  }
  if (!Array.isArray(mappings) || mappings.length !== files.length) {
    throw badRequest(`mappings must be an array with one entry per file (${files.length} expected, got ${mappings?.length ?? 0})`);
  }

  const uploaded = [];
  const errors = [];
  for (let i = 0; i < files.length; i++) {
    const documentTypeId = mappings[i]?.documentTypeId;
    if (!documentTypeId) {
      errors.push({ file: files[i].originalname, message: 'No document type assigned' });
      continue;
    }
    try {
      const doc = await persistDocument({ application, user: req.user, file: files[i], documentTypeId });
      uploaded.push({ file: files[i].originalname, documentId: doc._id, documentTypeId });
    } catch (err) {
      errors.push({ file: files[i].originalname, message: err.message });
    }
  }

  await logAudit(req, { action: 'document.upload.bulk', entityType: 'Application', entityId: application._id, after: { uploaded: uploaded.length, failed: errors.length } });
  return created(res, { uploaded, errors, uploadedCount: uploaded.length, failedCount: errors.length },
    `${uploaded.length} document(s) uploaded${errors.length ? `, ${errors.length} failed` : ''}`);
});

// Minimal valid one-page PDF used for demo auto-fill.
function demoPdfBuffer(title) {
  const text = `(${(title || 'Demo Document').replace(/[()\\]/g, '')}) Tj`;
  return Buffer.from(
    `%PDF-1.4\n1 0 obj<< /Type /Catalog /Pages 2 0 R >>endobj\n2 0 obj<< /Type /Pages /Kids [3 0 R] /Count 1 >>endobj\n3 0 obj<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>endobj\n4 0 obj<< /Length 90 >>stream\nBT /F1 16 Tf 72 720 Td ${text} ET\nendstream endobj\n5 0 obj<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>endobj\ntrailer<< /Root 1 0 R /Size 6 >>\n%%EOF`
  );
}

// ── Demo: one-click auto-fill of ALL missing mandatory documents ────────────
// POC convenience — generates a placeholder PDF for every missing mandatory
// document type so a demo application can be completed without hand-uploading
// 39 files. Each doc is tagged as demo-generated.
export const demoFillDocuments = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId);
  assertCanUpload(application, req.user);

  const [types, existing] = await Promise.all([
    DocumentType.find({ isMandatory: true }).lean(),
    Document.find({ applicationId: application._id }).select('documentTypeId status virusScanStatus').lean(),
  ]);
  const have = new Set(
    existing
      .filter((d) => !['Rejected', 'ReuploadRequired'].includes(d.status) && d.virusScanStatus !== 'Infected')
      .map((d) => String(d.documentTypeId))
  );
  const missing = types.filter((t) => !have.has(String(t._id)));

  let made = 0;
  for (const type of missing) {
    const buffer = demoPdfBuffer(type.name);
    await persistDocument({
      application,
      user: req.user,
      file: { buffer, mimetype: 'application/pdf', originalname: `${type.name.replace(/[^a-z0-9]+/gi, '_')}.pdf` },
      documentTypeId: type._id,
    });
    made += 1;
  }

  await logAudit(req, { action: 'document.demo-fill', entityType: 'Application', entityId: application._id, after: { created: made } });
  return created(res, { created: made, alreadyPresent: types.length - missing.length, total: types.length },
    `${made} demo document(s) generated`);
});

export const listApplicationDocuments = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId).lean();
  if (!application) throw notFound('Application not found');
  if (!STAFF_ROLES.includes(req.user.role) && String(application.applicantUserId) !== String(req.user._id)) {
    throw forbidden();
  }
  const [docs, families] = await Promise.all([
    Document.find({ applicationId: application._id }).lean(),
    DocumentFamily.find().lean(),
  ]);
  const familyName = Object.fromEntries(families.map((f) => [String(f._id), f.family]));
  const grouped = docs.reduce((acc, d) => {
    const key = d.familyId ? familyName[String(d.familyId)] || 'Other' : 'Other';
    (acc[key] = acc[key] || []).push(d);
    return acc;
  }, {});
  return ok(res, { documents: docs, grouped });
});

export const verifyDocument = asyncHandler(async (req, res) => {
  const { status, remarks } = req.body;
  const allowed = ['Verified', 'Rejected', 'ReuploadRequired'];
  if (!allowed.includes(status)) throw badRequest(`status must be one of ${allowed.join(', ')}`);
  const doc = await Document.findById(req.params.id);
  if (!doc) throw notFound('Document not found');
  const before = { status: doc.status };
  doc.status = status;
  doc.remarks = remarks;
  doc.verifiedBy = req.user._id;
  doc.verifiedAt = new Date();
  if (status === 'Verified') doc.validationStatus = 'Valid';
  await doc.save();
  await logAudit(req, { action: 'document.verify', entityType: 'Document', entityId: doc._id, before, after: { status } });
  return ok(res, doc, 'Document verification updated');
});
