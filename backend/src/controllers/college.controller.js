import College, { COLLEGE_STATUS } from '../models/College.js';
import Application from '../models/Application.js';
import InspectionSession from '../models/InspectionSession.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok, created, paginate } from '../utils/apiResponse.js';
import { notFound } from '../utils/ApiError.js';
import { logAudit } from '../services/audit.service.js';

const SORTABLE = { name: { name: 1 }, '-name': { name: -1 }, established: { establishedYear: 1 }, '-established': { establishedYear: -1 }, intake: { intake: -1 } };

// Map a College doc to the frontend-facing shape used by /colleges.
function present(c) {
  return {
    id: c._id,
    collegeCode: c.collegeCode,
    name: c.name,
    city: c.city,
    state: c.state,
    grade: c.grade,
    intake: c.intake,
    chairs: c.chairs,
    beds: c.beds,
    established: c.establishedYear,
    status: c.status,
    programs: c.programs,
    geoLocation: c.geoLocation,
  };
}

export const listColleges = asyncHandler(async (req, res) => {
  const { search, state, city, status, program, grade, sort = 'name' } = req.query;
  const page = Math.max(1, parseInt(req.query.page || '1', 10));
  const limit = Math.min(100, Math.max(1, parseInt(req.query.limit || '12', 10)));

  const filter = {};
  if (state) filter.state = state;
  if (city) filter.city = city;
  if (status && status !== 'All') filter.status = status;
  if (program) filter.programs = program;
  if (grade) filter.grade = grade;
  if (search) {
    const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = [{ name: rx }, { city: rx }, { state: rx }];
  }

  const [items, total] = await Promise.all([
    College.find(filter)
      .sort(SORTABLE[sort] || SORTABLE.name)
      .skip((page - 1) * limit)
      .limit(limit)
      .lean(),
    College.countDocuments(filter),
  ]);

  // Status tab counts (respect search/state filters, ignore the status filter itself).
  const countFilter = { ...filter };
  delete countFilter.status;
  const byStatus = await College.aggregate([
    { $match: countFilter },
    { $group: { _id: '$status', n: { $sum: 1 } } },
  ]);
  const counts = { All: 0 };
  COLLEGE_STATUS.forEach((s) => (counts[s] = 0));
  byStatus.forEach((row) => {
    counts[row._id] = row.n;
    counts.All += row.n;
  });

  const payload = paginate(items.map(present), { page, limit, total });
  payload.counts = counts;
  return ok(res, payload);
});

export const getCollege = asyncHandler(async (req, res) => {
  const college = await College.findById(req.params.id).lean();
  if (!college) throw notFound('College not found');

  const [applications, inspections] = await Promise.all([
    Application.find({ collegeId: college._id }).select('applicationNo workflowKey status submittedAt').lean(),
    InspectionSession.find({ collegeId: college._id }).select('inspectionNo workflowKey status score verdict createdAt').lean(),
  ]);

  return ok(res, { ...present(college), profile: college, applications, inspections });
});

export const createCollege = asyncHandler(async (req, res) => {
  const college = await College.create({ ...req.body, createdBy: req.user._id });
  await logAudit(req, { action: 'college.create', entityType: 'College', entityId: college._id, after: college });
  return created(res, present(college), 'College created');
});

export const updateCollege = asyncHandler(async (req, res) => {
  const before = await College.findById(req.params.id).lean();
  if (!before) throw notFound('College not found');
  const college = await College.findByIdAndUpdate(req.params.id, req.body, { new: true, runValidators: true });
  await logAudit(req, { action: 'college.update', entityType: 'College', entityId: college._id, before, after: college });
  return ok(res, present(college), 'College updated');
});

export const deleteCollege = asyncHandler(async (req, res) => {
  const college = await College.findByIdAndDelete(req.params.id);
  if (!college) throw notFound('College not found');
  await logAudit(req, { action: 'college.delete', entityType: 'College', entityId: college._id, before: college });
  return ok(res, null, 'College deleted');
});

export const collegeInspections = asyncHandler(async (req, res) => {
  const items = await InspectionSession.find({ collegeId: req.params.id }).sort({ createdAt: -1 }).lean();
  return ok(res, items);
});

export const collegeApplications = asyncHandler(async (req, res) => {
  const items = await Application.find({ collegeId: req.params.id }).sort({ createdAt: -1 }).lean();
  return ok(res, items);
});
