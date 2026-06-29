import mongoose from 'mongoose';
import User from '../models/User.js';
import College from '../models/College.js';
import Application from '../models/Application.js';
import InspectionSession from '../models/InspectionSession.js';
import InspectionProforma from '../models/InspectionProforma.js';
import InspectionEvidence from '../models/InspectionEvidence.js';
import InspectionEvent from '../models/InspectionEvent.js';
import VideoAnalysis from '../models/VideoAnalysis.js';
import Document from '../models/Document.js';
import AuditLog from '../models/AuditLog.js';
import Workflow from '../models/Workflow.js';
import DocumentType from '../models/DocumentType.js';
import EquipmentRequirement from '../models/EquipmentRequirement.js';
import Regulation from '../models/Regulation.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok, created, paginate } from '../utils/apiResponse.js';
import { notFound } from '../utils/ApiError.js';
import { logAudit } from '../services/audit.service.js';

export const dashboard = asyncHandler(async (req, res) => {
  const [colleges, users, pendingApplications, scheduledInspections, openDeficiencies, pendingDocs] = await Promise.all([
    College.countDocuments(),
    User.countDocuments(),
    Application.countDocuments({ status: { $in: ['Submitted', 'Under Scrutiny', 'Deficiency'] } }),
    InspectionSession.countDocuments({ status: { $in: ['Scheduled', 'Started'] } }),
    Application.countDocuments({ 'deficiencies.status': 'Open' }),
    Document.countDocuments({ status: 'Uploaded' }),
  ]);
  return ok(res, { colleges, users, pendingApplications, scheduledInspections, openDeficiencies, pendingDocs });
});

export const listUsers = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const limit = Math.min(100, parseInt(req.query.limit || '20', 10));
  const filter = {};
  if (req.query.role) filter.role = req.query.role;
  const [items, total] = await Promise.all([
    User.find(filter).select('-passwordHash').sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    User.countDocuments(filter),
  ]);
  return ok(res, paginate(items, { page, limit, total }));
});

export const setUserStatus = asyncHandler(async (req, res) => {
  const user = await User.findById(req.params.id);
  if (!user) throw notFound('User not found');
  user.isActive = !!req.body.isActive;
  await user.save();
  await logAudit(req, { action: 'admin.user.status', entityType: 'User', entityId: user._id, after: { isActive: user.isActive } });
  return ok(res, user.toSafeJSON(), 'User status updated');
});

export const auditLogs = asyncHandler(async (req, res) => {
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const limit = Math.min(200, parseInt(req.query.limit || '50', 10));
  const filter = {};
  if (req.query.entityType) filter.entityType = req.query.entityType;
  if (req.query.action) filter.action = req.query.action;
  const [items, total] = await Promise.all([
    AuditLog.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit).lean(),
    AuditLog.countDocuments(filter),
  ]);
  return ok(res, paginate(items, { page, limit, total }));
});

// Generic upsert helpers for master data editors.
function masterUpsert(Model, keyField, action) {
  return asyncHandler(async (req, res) => {
    const key = req.body[keyField];
    let doc;
    if (key) {
      doc = await Model.findOneAndUpdate({ [keyField]: key }, req.body, { new: true, upsert: true, runValidators: true, setDefaultsOnInsert: true });
    } else {
      doc = await Model.create(req.body);
    }
    await logAudit(req, { action, entityType: Model.modelName, entityId: doc._id });
    return created(res, doc, `${Model.modelName} saved`);
  });
}

export const upsertWorkflow = masterUpsert(Workflow, 'key', 'admin.master.workflow');
export const upsertEquipment = masterUpsert(EquipmentRequirement, 'key', 'admin.master.equipment');
export const upsertRegulation = masterUpsert(Regulation, 'sectionNo', 'admin.master.regulation');

export const upsertDocumentType = asyncHandler(async (req, res) => {
  const doc = req.body._id
    ? await DocumentType.findByIdAndUpdate(req.body._id, req.body, { new: true, runValidators: true })
    : await DocumentType.create(req.body);
  await logAudit(req, { action: 'admin.master.documentType', entityType: 'DocumentType', entityId: doc._id });
  return created(res, doc, 'DocumentType saved');
});

// ── Cleanup: remove ALL application-related data for a fresh start ──────
export const cleanupAllApplicationData = asyncHandler(async (req, res) => {
  const Counter = mongoose.models.Counter || mongoose.model('Counter', new mongoose.Schema({ _id: String, seq: Number }));
  const results = {};
  const models = [
    ['applications', Application],
    ['documents', Document],
    ['inspectionSessions', InspectionSession],
    ['inspectionProformas', InspectionProforma],
    ['inspectionEvents', InspectionEvent],
    ['inspectionEvidences', InspectionEvidence],
    ['videoAnalyses', VideoAnalysis],
    ['auditLogs', AuditLog],
    ['counters', Counter],
  ];
  for (const [label, Model] of models) {
    try {
      const r = await Model.deleteMany({});
      results[label] = r.deletedCount;
    } catch (e) {
      results[label] = `error: ${e.message}`;
    }
  }
  return ok(res, results, 'All application data cleared. Users, colleges, and master data preserved.');
});
