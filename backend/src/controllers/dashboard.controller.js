import Application from '../models/Application.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok } from '../utils/apiResponse.js';
import { notFound, forbidden } from '../utils/ApiError.js';
import { computeGuidance } from '../services/guidance.service.js';
import { listNotifications, markRead } from '../services/notification.service.js';

const STAFF_ROLES = ['admin', 'dci', 'committee', 'govt', 'university', 'inspector', 'assessor', 'observer', 'case_officer', 'scrutiny_officer', 'compliance_officer'];

// Which states each staff role is actively working (for the queue summary).
const ROLE_QUEUE = {
  scrutiny_officer: ['Under Scrutiny'],
  case_officer: ['Submitted', 'Inspection Scheduled'],
  assessor: ['AI Inspection', 'Assessor Review'],
  inspector: ['AI Inspection', 'Assessor Review'],
  observer: ['AI + Observer'],
  committee: ['EC Review'],
  govt: ['Government Decision', 'Letter of Intent', 'Letter of Permission'],
  compliance_officer: ['Deficiency'],
};

// GET /api/dashboard/workflow-guidance[?applicationId=]
// With an applicationId → per-case guidance. Without → a role queue + per-case
// guidance for everything the caller is currently responsible for.
export const workflowGuidance = asyncHandler(async (req, res) => {
  const { applicationId } = req.query;
  const isStaff = STAFF_ROLES.includes(req.user.role);

  if (applicationId) {
    const app = await Application.findById(applicationId).lean();
    if (!app) throw notFound('Application not found');
    if (!isStaff && String(app.applicantUserId) !== String(req.user._id)) throw forbidden();
    return ok(res, computeGuidance(req.user.role, app));
  }

  const filter = {};
  if (!isStaff) {
    filter.applicantUserId = req.user._id;
  } else if (ROLE_QUEUE[req.user.role]) {
    filter.status = { $in: ROLE_QUEUE[req.user.role] };
  }
  const apps = await Application.find(filter).sort({ updatedAt: -1 }).limit(100).lean();
  const items = apps.map((a) => computeGuidance(req.user.role, a));
  return ok(res, { role: req.user.role, count: items.length, items });
});

// GET /api/notifications
export const getNotifications = asyncHandler(async (req, res) => {
  const unreadOnly = req.query.unreadOnly === 'true';
  const items = await listNotifications(req.user._id, { unreadOnly });
  return ok(res, items);
});

// POST /api/notifications/read  { ids?: [] }  (omit ids to mark all read)
export const markNotificationsRead = asyncHandler(async (req, res) => {
  await markRead(req.user._id, req.body?.ids);
  return ok(res, { ok: true }, 'Notifications marked read');
});
