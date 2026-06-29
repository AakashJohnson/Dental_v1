import mongoose from 'mongoose';
import Notification from '../models/Notification.js';
import User from '../models/User.js';
import { STATUS } from '../constants/workflow.js';

// Skip all persistence when there is no live DB connection (e.g. unit tests).
function dbReady() {
  return mongoose.connection?.readyState === 1;
}

// ─────────────────────────────────────────────────────────────────────────────
// Notification service. Fire-and-forget; never throws into the request path.
// Role-scoped — staff notifications carry only the application number + state,
// NOT restricted college detail. The applicant/consultant get richer, own-case
// messages because they already own the data.
// ─────────────────────────────────────────────────────────────────────────────

async function resolveStaffUserIds(roles = []) {
  if (!roles.length) return [];
  const users = await User.find({ role: { $in: roles }, isActive: true }).select('_id role').lean();
  return users.map((u) => ({ userId: u._id, role: u.role }));
}

// Resolve the applicant + any linked consultants for an application.
async function resolveApplicantTargets(application) {
  const targets = [];
  if (application.applicantUserId) {
    targets.push({ userId: application.applicantUserId, role: 'applicant' });
  }
  if (application.collegeId) {
    const consultants = await User.find({
      role: 'consultant',
      isActive: true,
      delegatedColleges: application.collegeId,
    })
      .select('_id role')
      .lean();
    consultants.forEach((c) => targets.push({ userId: c._id, role: c.role }));
  }
  return targets;
}

export async function createNotifications(application, targets, { type, message, fromStatus, toStatus }) {
  if (!targets.length) return;
  const docs = targets
    .filter((t) => t.userId)
    .map((t) => ({
      userId: t.userId,
      role: t.role,
      applicationId: application._id,
      applicationNo: application.applicationNo,
      type,
      message: t.message || message,
      fromStatus,
      toStatus,
    }));
  if (docs.length) await Notification.insertMany(docs, { ordered: false });
}

// Per-state recipients + messages. Staff messages are deliberately generic.
export const TRANSITION_PLAN = {
  // Return-incomplete (Submitted → Draft): tell the applicant what to fix.
  [STATUS.DRAFT]: {
    applicant: 'Your application was returned as incomplete. Complete the missing items and resubmit.',
    staffRoles: [],
    staff: '',
  },
  [STATUS.SUBMITTED]: {
    applicant: 'Your application has been submitted and received by the Central Government.',
    staffRoles: ['case_officer', 'scrutiny_officer'],
    staff: 'A new application has been submitted and is awaiting government intake.',
  },
  [STATUS.UNDER_SCRUTINY]: {
    applicant: 'Your application has been forwarded to the Council for technical scrutiny.',
    staffRoles: ['scrutiny_officer', 'case_officer'],
    staff: 'An application has been forwarded for technical scrutiny.',
  },
  [STATUS.INSPECTION_SCHEDULED]: {
    applicant: 'Scrutiny passed. An on-site joint assessment has been scheduled.',
    staffRoles: ['case_officer', 'assessor', 'observer'],
    staff: 'An inspection has been scheduled — review your assignment and availability.',
  },
  [STATUS.AI_INSPECTION]: {
    applicant: 'The on-site AI inspection (DantaDrishti) has started.',
    staffRoles: ['assessor', 'observer'],
    staff: 'AI inspection capture has started for an assigned application.',
  },
  [STATUS.AI_OBSERVER]: {
    applicant: 'AI findings are ready and under independent observer verification.',
    staffRoles: ['observer'],
    staff: 'AI findings are ready for your verification.',
  },
  [STATUS.ASSESSOR_REVIEW]: {
    applicant: 'Observer verification complete. Assessors are finalising the report.',
    staffRoles: ['assessor'],
    staff: 'Verified evidence is ready — assemble and co-sign the Joint Assessment Report.',
  },
  [STATUS.EC_REVIEW]: {
    applicant: 'The Joint Assessment Report has been submitted to the Expert Committee.',
    staffRoles: ['committee'],
    staff: 'A signed assessment report is on the EC agenda for decision.',
  },
  [STATUS.DEFICIENCY]: {
    applicant: 'A Deficiency Letter has been issued. Please submit your compliance within the window.',
    staffRoles: ['compliance_officer'],
    staff: 'A deficiency case has been raised and added to the compliance backlog.',
  },
  [STATUS.GOVERNMENT_DECISION]: {
    applicant: 'The EC recommendation has been forwarded to the Central Government for decision.',
    staffRoles: ['govt'],
    staff: 'An EC recommendation is pending your decision.',
  },
  [STATUS.LETTER_OF_INTENT]: {
    applicant: 'A Letter of Intent has been issued. Accept the conditions and furnish the bank guarantee.',
    staffRoles: ['govt'],
    staff: 'A Letter of Intent has been issued; awaiting acceptance + bank guarantee.',
  },
  [STATUS.LETTER_OF_PERMISSION]: {
    applicant: 'Your Letter of Permission / Recognition has been issued.',
    staffRoles: ['govt'],
    staff: 'A Letter of Permission has been issued.',
  },
  [STATUS.APPROVED]: {
    applicant: 'Your application has been approved. The institution profile has been updated.',
    staffRoles: ['admin'],
    staff: 'An application has reached APPROVED.',
  },
  [STATUS.REJECTED]: {
    applicant: 'Your application has been rejected. See the recorded rationale.',
    staffRoles: [],
    staff: '',
  },
  [STATUS.WITHDRAWN]: {
    applicant: 'An adverse decision (withdrawal of recognition) has been recorded on your case.',
    staffRoles: [],
    staff: '',
  },
  [STATUS.STOPPED]: {
    applicant: 'An adverse decision (stoppage of admissions) has been recorded on your case.',
    staffRoles: [],
    staff: '',
  },
};

// Emit notifications for a status transition. Safe to await or fire-and-forget.
export async function notifyTransition(application, fromStatus, toStatus) {
  try {
    if (!dbReady()) return;
    const plan = TRANSITION_PLAN[toStatus];
    if (!plan) return;
    const targets = [];
    if (plan.applicant) {
      const applicantTargets = await resolveApplicantTargets(application);
      applicantTargets.forEach((t) => targets.push({ ...t, message: plan.applicant }));
    }
    if (plan.staffRoles?.length && plan.staff) {
      const staff = await resolveStaffUserIds(plan.staffRoles);
      staff.forEach((t) => targets.push({ ...t, message: plan.staff }));
    }
    await createNotifications(application, targets, {
      type: 'status_changed',
      message: plan.staff || plan.applicant,
      fromStatus,
      toStatus,
    });
  } catch {
    // never break the request path on notification failure
  }
}

// Ad-hoc event notification (clarification, bank-guarantee pending, etc.).
export async function notifyEvent(application, { type, applicantMessage, staffRoles = [], staffMessage }) {
  try {
    if (!dbReady()) return;
    const targets = [];
    if (applicantMessage) {
      const applicantTargets = await resolveApplicantTargets(application);
      applicantTargets.forEach((t) => targets.push({ ...t, message: applicantMessage }));
    }
    if (staffRoles.length && staffMessage) {
      const staff = await resolveStaffUserIds(staffRoles);
      staff.forEach((t) => targets.push({ ...t, message: staffMessage }));
    }
    await createNotifications(application, targets, { type, message: staffMessage || applicantMessage });
  } catch {
    // swallow
  }
}

export async function listNotifications(userId, { unreadOnly = false, limit = 50 } = {}) {
  const filter = { userId };
  if (unreadOnly) filter.read = false;
  return Notification.find(filter).sort({ createdAt: -1 }).limit(limit).lean();
}

export async function markRead(userId, ids) {
  const filter = { userId };
  if (Array.isArray(ids) && ids.length) filter._id = { $in: ids };
  return Notification.updateMany(filter, { $set: { read: true } });
}
