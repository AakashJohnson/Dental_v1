import Workflow from '../models/Workflow.js';
import DocumentFamily from '../models/DocumentFamily.js';
import DocumentType from '../models/DocumentType.js';
import EquipmentRequirement from '../models/EquipmentRequirement.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';
import { notFound } from '../utils/ApiError.js';

export const listWorkflows = asyncHandler(async (req, res) => {
  const items = await Workflow.find({ isActive: true }).sort({ n: 1 }).lean();
  return ok(res, items);
});

export const getWorkflow = asyncHandler(async (req, res) => {
  const wf = await Workflow.findOne({ key: req.params.key }).lean();
  if (!wf) throw notFound('Workflow not found');

  // Attach linked document families (+their types) and equipment requirements.
  const [families, equipmentRequirements] = await Promise.all([
    DocumentFamily.find({ isActive: true }).sort({ order: 1 }).lean(),
    EquipmentRequirement.find({ isActive: true }).sort({ order: 1 }).lean(),
  ]);

  const types = await DocumentType.find({
    $or: [{ requiredForWorkflows: wf.key }, { requiredForWorkflows: { $size: 0 } }],
  }).lean();
  const typesByFamily = types.reduce((acc, t) => {
    const k = String(t.familyId);
    (acc[k] = acc[k] || []).push(t);
    return acc;
  }, {});
  const documentFamilies = families.map((f) => ({ ...f, items: typesByFamily[String(f._id)] || [] }));

  return ok(res, { ...wf, documentFamilies, equipmentRequirements });
});
