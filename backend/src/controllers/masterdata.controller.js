import DocumentFamily from '../models/DocumentFamily.js';
import DocumentType from '../models/DocumentType.js';
import EquipmentRequirement from '../models/EquipmentRequirement.js';
import Regulation from '../models/Regulation.js';
import SiteContent from '../models/SiteContent.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';

async function contentValue(key, fallback = []) {
  const doc = await SiteContent.findOne({ key, isActive: true }).lean();
  return doc ? doc.value : fallback;
}

export const listDocumentFamilies = asyncHandler(async (req, res) => {
  const families = await DocumentFamily.find({ isActive: true }).sort({ order: 1 }).lean();
  const types = await DocumentType.find().sort({ order: 1 }).lean();
  const byFamily = types.reduce((acc, t) => {
    const k = String(t.familyId);
    (acc[k] = acc[k] || []).push({ id: t._id, name: t.name, mandatory: t.isMandatory, clause: t.clause });
    return acc;
  }, {});
  const data = families.map((f) => ({
    id: f._id,
    family: f.family,
    clause: f.clause,
    count: f.count ?? (byFamily[String(f._id)] || []).length,
    items: byFamily[String(f._id)] || [],
  }));
  return ok(res, data);
});

export const listEquipmentRequirements = asyncHandler(async (req, res) => {
  const items = await EquipmentRequirement.find({ isActive: true }).sort({ order: 1 }).lean();
  return ok(res, items);
});

export const listRegulations = asyncHandler(async (req, res) => {
  const filter = { isActive: true };
  if (req.query.category) filter.category = req.query.category;
  if (req.query.sectionNo) filter.sectionNo = req.query.sectionNo;
  const items = await Regulation.find(filter).sort({ order: 1 }).lean();
  return ok(res, items);
});

export const listEligibilityRules = asyncHandler(async (req, res) => {
  return ok(res, await contentValue('eligibility'));
});

export const listGuaranteeRules = asyncHandler(async (req, res) => {
  const fallback = [
    { intake: '50 admissions', guarantee: '₹100 lakh' },
    { intake: '100 admissions', guarantee: '₹200 lakh' },
  ];
  return ok(res, await contentValue('guarantee', fallback));
});

export const approvalProcess = asyncHandler(async (req, res) => {
  const [phases, landRequirements, chairPlan] = await Promise.all([
    contentValue('process_phases'),
    contentValue('land_requirements'),
    contentValue('chair_plan'),
  ]);
  return ok(res, { phases, landRequirements, chairPlan });
});

export const inspectionAbout = asyncHandler(async (req, res) => {
  const content = await contentValue('about_detection', {
    steps: [
      'Capture live video walkthrough.',
      'Detect objects using COCO-SSD in browser.',
      'Map detected objects to DCI Annexure-II categories.',
      'Score and generate report.',
    ],
  });
  const equipmentRequirements = await EquipmentRequirement.find({ isActive: true }).sort({ order: 1 }).lean();
  return ok(res, { ...content, equipmentRequirements });
});
