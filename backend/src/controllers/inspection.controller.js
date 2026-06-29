import InspectionSession from '../models/InspectionSession.js';
import InspectionEvent from '../models/InspectionEvent.js';
import InspectionEvidence from '../models/InspectionEvidence.js';
import InspectionAssignment from '../models/InspectionAssignment.js';
import Availability from '../models/Availability.js';
import EquipmentRequirement from '../models/EquipmentRequirement.js';
import Application from '../models/Application.js';
import College from '../models/College.js';
import User from '../models/User.js';
import asyncHandler from '../utils/asyncHandler.js';
import { ok, created } from '../utils/apiResponse.js';
import { badRequest, notFound } from '../utils/ApiError.js';
import { nextSequence } from '../services/sequence.service.js';
import { calculateInspectionScore } from '../services/scoring.service.js';
import { generateInspectionReport } from '../services/report.service.js';
import { saveBuffer, dataUrlToBuffer } from '../services/storage.service.js';
import { logAudit } from '../services/audit.service.js';
import { assertScrutinyReady, syncApplicationStatus, transitionApplication } from '../services/application-workflow.service.js';
import { runAiAnalysis } from '../services/ai-analysis.service.js';
import { resolveNorms, purposeForWorkflow } from '../services/norm.service.js';
import { buildFindingsFromSession } from '../services/ai-findings.service.js';
import { notifyEvent } from '../services/notification.service.js';
import { pickObserver, defaultWindow } from '../services/observer-allocation.service.js';
import InspectionProforma from '../models/InspectionProforma.js';
import crypto from 'crypto';
import { STATUS } from '../constants/workflow.js';
import { assertAction } from '../middleware/roles.js';
import { ACTIONS, isDciAdmin } from '../constants/permissions.js';

const STAFF_ROLES = ['admin', 'dci', 'committee', 'govt', 'university', 'inspector', 'assessor', 'observer', 'case_officer', 'scrutiny_officer', 'compliance_officer'];

// ── Step 1 — schedule / create an inspection session ────────────────────────
export const createInspection = asyncHandler(async (req, res) => {
  const { applicationId, collegeId, workflowKey, scheduledAt, purpose, mode } = req.body;
  if (!applicationId) throw badRequest('applicationId is required');
  const application = await Application.findById(applicationId);
  if (!application) throw badRequest('applicationId does not reference an existing application');
  // Scheduling happens from Under Scrutiny (scrutiny pass) or after Deficiency
  // re-verification (which already moved the case to Inspection Scheduled).
  if (![STATUS.UNDER_SCRUTINY, STATUS.INSPECTION_SCHEDULED].includes(application.status)) {
    throw badRequest('Application must be Under Scrutiny (or in Inspection Scheduled for re-verification) before scheduling an inspection');
  }
  // Only the Case Officer schedules the inspection (DCI admin: override only).
  assertAction(req, ACTIONS.INSPECTION_SCHEDULE, application);
  if (application.status === STATUS.UNDER_SCRUTINY) await assertScrutinyReady(application);

  const session = await InspectionSession.create({
    inspectionNo: await nextSequence('INS'),
    applicationId,
    collegeId: collegeId || application.collegeId,
    workflowKey: workflowKey || application.workflowKey,
    purpose: purpose || application.purpose,
    mode: mode || 'Live',
    scheduledAt,
    conductedBy: req.user._id,
    status: 'Scheduled',
  });

  if (application.status === STATUS.UNDER_SCRUTINY) {
    await transitionApplication({
      application,
      toStatus: STATUS.INSPECTION_SCHEDULED,
      action: 'SCHEDULE_INSPECTION',
      actorRole: req.user.role,
      actorId: req.user._id,
      reason: 'Scrutiny passed — inspection scheduled',
    });
  }
  await logAudit(req, { action: 'inspection.create', entityType: 'InspectionSession', entityId: session._id });
  return created(res, { sessionId: session._id, inspectionNo: session.inspectionNo, status: session.status });
});

// ── Allocate a virtual observer + open a self-walkthrough window ─────────────
// The "online" AI-inspection modality: allocate the least-loaded observer, open
// a recording window for the college, and move the case to Inspection Scheduled.
export const allocateInspection = asyncHandler(async (req, res) => {
  const { applicationId, windowStart, windowEnd } = req.body;
  if (!applicationId) throw badRequest('applicationId is required');
  const application = await Application.findById(applicationId);
  if (!application) throw badRequest('applicationId does not reference an existing application');
  if (![STATUS.UNDER_SCRUTINY, STATUS.INSPECTION_SCHEDULED].includes(application.status)) {
    throw badRequest('A virtual observer can only be allocated while the application is Under Scrutiny or Inspection Scheduled');
  }
  // Only the Case Officer schedules/allocates the inspection (DCI admin: override only).
  assertAction(req, ACTIONS.INSPECTION_SCHEDULE, application);

  const observer = await pickObserver();
  const win = windowStart || windowEnd
    ? { start: windowStart ? new Date(windowStart) : undefined, end: windowEnd ? new Date(windowEnd) : undefined }
    : defaultWindow();

  const session = await InspectionSession.create({
    inspectionNo: await nextSequence('INS'),
    applicationId: application._id,
    collegeId: application.collegeId,
    workflowKey: application.workflowKey,
    purpose: `${application.purpose || 'Inspection'} — AI self-walkthrough`,
    mode: 'SelfWalkthrough',
    status: 'AwaitingWalkthrough',
    scheduledAt: win.start,
    window: win,
    allocatedObserverId: observer?._id,
    observerIds: observer ? [observer._id] : [],
    conductedBy: req.user._id,
  });

  if (application.status === STATUS.UNDER_SCRUTINY) {
    await transitionApplication({
      application,
      toStatus: STATUS.INSPECTION_SCHEDULED,
      action: 'ALLOCATE_OBSERVER',
      actorRole: req.user.role,
      actorId: req.user._id,
      reason: 'Virtual observer allocated — self-walkthrough window opened',
    });
  }

  await notifyEvent(application, {
    type: 'inspection_scheduled',
    applicantMessage: 'A virtual observer has been allocated and a self-walkthrough recording window has opened for your application.',
    staffRoles: ['observer'],
    staffMessage: 'You have been allocated a self-walkthrough inspection to review.',
  });
  await logAudit(req, {
    action: 'inspection.allocate',
    entityType: 'InspectionSession',
    entityId: session._id,
    after: { observer: observer?._id ? String(observer._id) : null, status: application.status },
  });

  const populated = await InspectionSession.findById(session._id)
    .populate('applicationId', 'applicationNo status')
    .populate('allocatedObserverId', 'name')
    .lean();
  return created(res, populated);
});

// ── Team assignment + COI + schedule (gates Inspection Scheduled → AI Inspection) ─
export const assignTeam = asyncHandler(async (req, res) => {
  const { assessorIds, observerId, schedule, coi, approveSchedule } = req.body;
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.INSPECTION_SCHEDULED) throw badRequest('Team can only be assigned while in Inspection Scheduled');

  // ACTION-PERMISSION gate: only CASE_OFFICER may assign the inspection team.
  // A DCI admin is rejected here unless they pass an explicit, reasoned override
  // (brief §1/§2/§6) — being DCI Admin alone is never sufficient.
  const viaOverride = assertAction(req, ACTIONS.INSPECTION_ASSIGN_TEAM, application);

  const assessors = Array.from(new Set((assessorIds || []).map(String)));
  if (assessors.length < 2) throw badRequest('At least 2 distinct assessors must be assigned');
  if (!observerId) throw badRequest('An observer must be assigned');

  const team = [...assessors, String(observerId)];
  const users = await User.find({ _id: { $in: team } }).select('role conflictColleges').lean();
  const userById = new Map(users.map((u) => [String(u._id), u]));

  const scheduleDays = Array.isArray(schedule) && schedule.length
    ? schedule.map((s) => ({ date: new Date(s.date), scope: s.scope }))
    : [];

  // Availability check — if a member has a declared availability calendar, it must
  // cover the scheduled day(s); members with no calendar are treated as available.
  if (scheduleDays.length) {
    const avails = await Availability.find({ userId: { $in: team } });
    for (const a of avails) {
      const fits = scheduleDays.every((d) => a.covers(d.date));
      if (!fits) throw badRequest(`Assigned team member is unavailable on a scheduled date`, [{ field: 'schedule', message: String(a.userId) }]);
    }
  }

  // COI: explicit declarations + auto-detected conflicts (member's conflictColleges).
  const coiByUser = new Map((coi || []).map((c) => [String(c.userId), c]));
  const coiDeclarations = team.map((uid) => {
    const u = userById.get(uid);
    const declared = coiByUser.get(uid);
    const auto = !!u?.conflictColleges?.some((c) => String(c) === String(application.collegeId));
    return {
      userId: uid,
      role: assessors.includes(uid) ? 'assessor' : 'observer',
      // The Case Officer records each member's COI status at assignment, so a
      // declaration always exists; the gate then turns on whether any conflict is set.
      declared: true,
      hasConflict: declared ? !!declared.hasConflict || auto : auto,
      conflictReason: declared?.conflictReason || (auto ? 'Declared conflict with this college' : undefined),
    };
  });
  if (coiDeclarations.some((c) => c.hasConflict)) {
    throw badRequest('A conflict of interest was declared/detected for an assigned member — reassign the team', [
      { field: 'coi', message: 'No assigned member may have a conflict of interest' },
    ]);
  }

  // Only the Case Officer approves the schedule (a DCI admin only when acting
  // through the explicit override that already passed assertAction above).
  const canApprove = req.user.role === 'case_officer' || isDciAdmin(req.user.role) || viaOverride;
  const approved = canApprove && !!approveSchedule;
  const update = {
    applicationId: application._id,
    assessors,
    observer: observerId,
    schedule: scheduleDays,
    coiDeclarations,
    caseOfficerApproved: approved,
    approvedBy: approved ? req.user._id : undefined,
    approvedAt: approved ? new Date() : undefined,
    reverification: !!(application.complianceRound > 0),
  };
  // Issue per-visit credentials once the Case Officer approves the schedule (doc 03 §2.4).
  // Preserve any existing credential on re-assignment that doesn't re-approve.
  const existing = await InspectionAssignment.findOne({ applicationId: application._id }).select('visitCredentials').lean();
  if (approved && !existing?.visitCredentials) {
    update.visitCredentials = `VISIT-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  }
  const assignment = await InspectionAssignment.findOneAndUpdate(
    { applicationId: application._id },
    update,
    { upsert: true, new: true, setDefaultsOnInsert: true }
  );

  // Once the schedule is approved, materialise a Scheduled InspectionSession so
  // the assigned AI inspector / assessor sees the inspection in their queue and
  // can start the on-site AI-assisted walkthrough. Idempotent — reuse any
  // existing open session for this application.
  if (approved) {
    const existingSession = await InspectionSession.findOne({
      applicationId: application._id,
      status: { $in: ['Scheduled', 'Started', 'AwaitingWalkthrough'] },
    }).select('_id');
    if (!existingSession) {
      await InspectionSession.create({
        inspectionNo: await nextSequence('INS'),
        applicationId: application._id,
        collegeId: application.collegeId,
        workflowKey: application.workflowKey,
        purpose: application.purpose,
        mode: 'Live',
        status: 'Scheduled',
        scheduledAt: scheduleDays?.[0]?.date || undefined,
        conductedBy: req.user._id,
      });
    }
  }

  await notifyEvent(application, {
    type: 'inspection_scheduled',
    applicantMessage: 'An inspection team and schedule have been assigned for your application.',
    staffRoles: ['assessor', 'observer'],
    staffMessage: assignment.visitCredentials
      ? `You have been assigned to an inspection (visit credentials: ${assignment.visitCredentials}) — review the schedule and declare any conflict of interest.`
      : 'You have been assigned to an inspection — review the schedule and declare any conflict of interest.',
  });
  await logAudit(req, { action: 'inspection.assign-team', entityType: 'Application', entityId: application._id, after: { assessors: assessors.length, observer: String(observerId), visitCredentials: assignment.visitCredentials } });
  return ok(res, { assignment, gates: assignment.gateStatus(), visitCredentials: assignment.visitCredentials }, 'Team assigned');
});

export const getAssignment = asyncHandler(async (req, res) => {
  const assignment = await InspectionAssignment.findOne({ applicationId: req.params.applicationId })
    .populate('assessors', 'name specialty region')
    .populate('observer', 'name');
  if (!assignment) throw notFound('No inspection assignment found for this application');
  return ok(res, { assignment, gates: assignment.gateStatus() });
});

// ── Inspection panel roster (Case Officer / DCI) ─────────────────────────────
// Returns the REAL assessor + observer users (with their Mongo _ids) so the
// team-assignment UI submits valid ObjectIds instead of static slugs. Each
// member carries the display attributes the builder needs (state/region,
// specialty, COI colleges, availability).
export const getRoster = asyncHandler(async (req, res) => {
  const users = await User.find({ role: { $in: ['assessor', 'observer'] } })
    .select('name role state region specialty conflictColleges isActive')
    .sort({ name: 1 })
    .lean();
  const shape = (u) => ({
    id: String(u._id),
    _id: String(u._id),
    name: u.name,
    role: u.role,
    state: u.state || u.region || '',
    region: u.region || u.state || '',
    specialities: u.specialty ? [u.specialty] : [],
    available: u.isActive !== false,
    conflictColleges: (u.conflictColleges || []).map(String),
  });
  const assessors = users.filter((u) => u.role === 'assessor').map(shape);
  const observers = users.filter((u) => u.role === 'observer').map(shape);
  return ok(res, { assessors, observers });
});

// ── Dedicated schedule approval (Case Officer) — doc 03 §2.4 ─────────────────
// Separate from team assignment so a Case Officer can approve a previously
// drafted team/schedule. Approval is what issues visit credentials and unblocks
// the on-site AI inspection; a DCI admin only passes via explicit override.
export const approveSchedule = asyncHandler(async (req, res) => {
  const application = await Application.findById(req.params.applicationId);
  if (!application) throw notFound('Application not found');
  if (application.status !== STATUS.INSPECTION_SCHEDULED) throw badRequest('Schedule can only be approved while in Inspection Scheduled');

  // ACTION-PERMISSION gate: only CASE_OFFICER may approve the schedule.
  assertAction(req, ACTIONS.INSPECTION_APPROVE_SCHEDULE, application);

  const assignment = await InspectionAssignment.findOne({ applicationId: application._id });
  if (!assignment) throw badRequest('Assign an inspection team before approving the schedule');

  const gates = assignment.gateStatus();
  if (!gates.teamComplete) throw badRequest('At least 2 assessors and 1 observer must be assigned before approval');
  if (!gates.coiClear) throw badRequest('All conflict-of-interest declarations must be cleared before approval');
  if (!gates.scheduled) throw badRequest('A schedule must be set before approval');

  assignment.caseOfficerApproved = true;
  assignment.approvedBy = req.user._id;
  assignment.approvedAt = new Date();
  if (!assignment.visitCredentials) {
    assignment.visitCredentials = `VISIT-${crypto.randomBytes(5).toString('hex').toUpperCase()}`;
  }
  await assignment.save();

  // Materialise a Scheduled session so the assigned AI inspector / assessor can
  // start the on-site AI walkthrough. Idempotent across re-approval.
  const openSession = await InspectionSession.findOne({
    applicationId: application._id,
    status: { $in: ['Scheduled', 'Started', 'AwaitingWalkthrough'] },
  }).select('_id');
  if (!openSession) {
    await InspectionSession.create({
      inspectionNo: await nextSequence('INS'),
      applicationId: application._id,
      collegeId: application.collegeId,
      workflowKey: application.workflowKey,
      purpose: application.purpose,
      mode: 'Live',
      status: 'Scheduled',
      scheduledAt: assignment.schedule?.[0]?.date || undefined,
      conductedBy: req.user._id,
    });
  }

  await notifyEvent(application, {
    type: 'inspection_scheduled',
    applicantMessage: 'Your inspection schedule has been approved.',
    staffRoles: ['assessor', 'observer'],
    staffMessage: `The inspection schedule has been approved (visit credentials: ${assignment.visitCredentials}).`,
  });
  await logAudit(req, { action: 'inspection.approve-schedule', entityType: 'Application', entityId: application._id, after: { visitCredentials: assignment.visitCredentials } });
  return ok(res, { assignment, gates: assignment.gateStatus(), visitCredentials: assignment.visitCredentials }, 'Schedule approved');
});

// ── Blind review for observers ──────────────────────────────────────────────
function caseCode(id) {
  return 'CASE-' + String(id || '').slice(-6).toUpperCase();
}
function redactForObserver(session, role) {
  if (role !== 'observer') return session;
  const code = caseCode(session._id);
  return {
    ...session,
    inspectionNo: code,
    blind: true,
    caseCode: code,
    purpose: undefined,
    collegeId: undefined,
    applicationId: session.applicationId ? { applicationNo: code, status: session.applicationId.status } : undefined,
  };
}

export const listInspections = asyncHandler(async (req, res) => {
  const filter = {};
  if (req.query.status) filter.status = req.query.status;
  if (req.query.collegeId) filter.collegeId = req.query.collegeId;
  if (req.query.applicationId) filter.applicationId = req.query.applicationId;
  if (!STAFF_ROLES.includes(req.user.role)) {
    const owned = await Application.find({ applicantUserId: req.user._id }).select('_id').lean();
    filter.applicationId = { $in: owned.map((a) => a._id) };
  }
  const items = await InspectionSession.find(filter)
    .populate('applicationId', 'applicationNo status purpose')
    .sort({ createdAt: -1 })
    .lean();
  return ok(res, items.map((s) => redactForObserver(s, req.user.role)));
});

export const getInspection = asyncHandler(async (req, res) => {
  const session = await InspectionSession.findById(req.params.sessionId)
    .populate('applicationId', 'applicationNo status purpose')
    .lean();
  if (!session) throw notFound('Inspection session not found');
  const [events, evidence] = await Promise.all([
    InspectionEvent.find({ sessionId: session._id }).sort({ createdAt: 1 }).lean(),
    InspectionEvidence.find({ sessionId: session._id }).sort({ createdAt: 1 }).lean(),
  ]);
  return ok(res, { ...redactForObserver(session, req.user.role), events, evidence });
});

// ── Step 2 — start the on-site visit (gated by the assignment) ──────────────
export const startInspection = asyncHandler(async (req, res) => {
  const session = await InspectionSession.findById(req.params.sessionId);
  if (!session) throw notFound('Inspection session not found');
  if (session.status !== 'Scheduled') throw badRequest('Only a scheduled inspection can be started');

  // Enforce the Inspection Scheduled → AI Inspection gates: ≥2 assessors + 1
  // observer + COI clear + availability + Case-Officer schedule approval.
  const assignment = await InspectionAssignment.findOne({ applicationId: session.applicationId });
  if (!assignment) throw badRequest('No team assignment exists — assign ≥2 assessors + an observer and approve the schedule first');
  const gates = assignment.gateStatus();
  if (!gates.ready) {
    throw badRequest('Inspection cannot start until all preconditions are met', [
      { field: 'gates', message: JSON.stringify(gates) },
    ]);
  }

  const application = await syncApplicationStatus(session.applicationId, [STATUS.INSPECTION_SCHEDULED], STATUS.AI_INSPECTION, {
    user: req.user,
    reason: 'Team on-site — AI inspection started',
  });
  session.status = 'Started';
  session.startedAt = new Date();
  session.mode = req.body.mode || session.mode;
  if (req.body.location) session.location = req.body.location;
  if (req.body.cameraDeviceInfo) session.cameraDeviceInfo = req.body.cameraDeviceInfo;
  await session.save();
  await InspectionEvent.create({ sessionId: session._id, eventType: 'system', text: 'Inspection started' });
  await logAudit(req, { action: 'inspection.start', entityType: 'InspectionSession', entityId: session._id });
  await logAudit(req, { action: 'application.status', entityType: 'Application', entityId: application._id, after: { status: application.status } });
  return ok(res, { sessionId: session._id, status: session.status, startedAt: session.startedAt });
});

// ── Step 3 — batch detection events ─────────────────────────────────────────
export const addEvents = asyncHandler(async (req, res) => {
  const session = await InspectionSession.findById(req.params.sessionId).select('_id status');
  if (!session) throw notFound('Inspection session not found');
  const events = Array.isArray(req.body.events) ? req.body.events : [];
  if (!events.length) throw badRequest('events array is required');
  const docs = events.map((e) => ({
    sessionId: session._id,
    eventType: e.eventType || 'detect',
    requirementKey: e.requirementKey,
    objectClass: e.objectClass,
    confidence: e.confidence,
    bbox: e.bbox,
    text: e.text,
    frameTime: e.frameTime,
  }));
  const inserted = await InspectionEvent.insertMany(docs);
  return created(res, { inserted: inserted.length });
});

// ── Step 4 — upload evidence snapshot ───────────────────────────────────────
export const uploadEvidence = asyncHandler(async (req, res) => {
  const session = await InspectionSession.findById(req.params.sessionId);
  if (!session) throw notFound('Inspection session not found');

  let stored;
  if (req.file) {
    stored = saveBuffer(req.file.buffer, { folder: `evidence/${session._id}`, mimeType: req.file.mimetype, originalName: req.file.originalname });
  } else if (req.body.image) {
    const decoded = dataUrlToBuffer(req.body.image);
    if (!decoded) throw badRequest('image must be a valid data URL, or send a multipart file');
    stored = saveBuffer(decoded.buffer, { folder: `evidence/${session._id}`, mimeType: decoded.mimeType, originalName: 'snapshot.jpg' });
  } else {
    throw badRequest('Provide a file (multipart) or base64 image');
  }

  let detectedObjects = [];
  if (req.body.detectedObjects) {
    try {
      detectedObjects = typeof req.body.detectedObjects === 'string' ? JSON.parse(req.body.detectedObjects) : req.body.detectedObjects;
    } catch {
      throw badRequest('detectedObjects must be valid JSON');
    }
  }

  const evidence = await InspectionEvidence.create({
    sessionId: session._id,
    applicationId: session.applicationId,
    collegeId: session.collegeId,
    uploadedBy: req.user._id,
    type: 'snapshot',
    fileUrl: stored.fileUrl,
    storageKey: stored.storageKey,
    mimeType: stored.mimeType,
    sizeBytes: stored.sizeBytes,
    sha256: stored.sha256,
    capturedAt: req.body.capturedAt ? new Date(req.body.capturedAt) : new Date(),
    detectedObjects,
    remarks: req.body.remarks,
  });

  await InspectionEvent.create({ sessionId: session._id, eventType: 'snapshot', text: 'Evidence snapshot captured' });
  await logAudit(req, { action: 'inspection.evidence', entityType: 'InspectionEvidence', entityId: evidence._id });
  return created(res, { evidenceId: evidence._id, fileUrl: evidence.fileUrl, sha256: evidence.sha256 });
});

// ── Step 5 — update summary counts ──────────────────────────────────────────
export const updateCounts = asyncHandler(async (req, res) => {
  const session = await InspectionSession.findById(req.params.sessionId);
  if (!session) throw notFound('Inspection session not found');
  session.summaryCounts = req.body.summaryCounts || {};
  await session.save();
  return ok(res, { sessionId: session._id, summaryCounts: session.summaryCounts });
});

async function reconcileCounts(session) {
  const claimed = session.summaryCounts || {};
  const agg = await InspectionEvent.aggregate([
    { $match: { sessionId: session._id, eventType: 'detect', requirementKey: { $ne: null } } },
    { $group: { _id: { req: '$requirementKey', cls: '$objectClass' } } },
    { $group: { _id: '$_id.req', distinctClasses: { $sum: 1 } } },
  ]);
  const detectedKeys = new Set(agg.map((a) => a._id));
  const reconciled = {};
  Object.keys(claimed).forEach((k) => {
    reconciled[k] = detectedKeys.has(k) ? Number(claimed[k] || 0) : 0;
  });
  return reconciled;
}

// ── Step 6 — complete & score (session-internal only) ───────────────────────
export const completeInspection = asyncHandler(async (req, res) => {
  const session = await InspectionSession.findById(req.params.sessionId);
  if (!session) throw notFound('Inspection session not found');
  if (session.status !== 'Started') throw badRequest('Only a started inspection can be completed');

  if (req.body.summaryCounts) session.summaryCounts = req.body.summaryCounts;
  const requirements = await EquipmentRequirement.find({ isActive: true }).sort({ order: 1 }).lean();
  const reconciled = await reconcileCounts(session);
  const proforma = await InspectionProforma.findOne({ applicationId: session.applicationId }).select('intake').lean();
  const intake = proforma?.intake || 100;
  const { rules } = await resolveNorms({ intake, purpose: purposeForWorkflow(session.workflowKey) });
  const minOverrides = Object.fromEntries(
    Object.values(rules).filter((r) => r.type === 'count' || r.type === 'numeric').map((r) => [r.key, Number(r.requiredValue)])
  );
  const { score, verdict, weightedGot, weightedTotal, checklistResult } = calculateInspectionScore(requirements, reconciled, minOverrides);

  session.score = score;
  session.verdict = verdict;
  session.weightedGot = weightedGot;
  session.weightedTotal = weightedTotal;
  session.checklistResult = checklistResult;
  session.summaryCounts = reconciled;
  session.status = 'Completed';
  session.endedAt = new Date();
  await session.save();
  await logAudit(req, { action: 'inspection.complete', entityType: 'InspectionSession', entityId: session._id, after: { score, verdict } });
  return ok(res, { sessionId: session._id, score, verdict, weightedGot, weightedTotal, checklistResult });
});

// ── Step 7 — generate report (session-internal) ─────────────────────────────
export const generateReport = asyncHandler(async (req, res) => {
  const session = await InspectionSession.findById(req.params.sessionId);
  if (!session) throw notFound('Inspection session not found');
  if (!['Completed', 'Submitted', 'Reviewed'].includes(session.status)) {
    throw badRequest('Inspection must be completed before generating a report');
  }
  const [college, application, evidence] = await Promise.all([
    session.collegeId ? College.findById(session.collegeId).lean() : null,
    session.applicationId ? Application.findById(session.applicationId).lean() : null,
    InspectionEvidence.find({ sessionId: session._id }).lean(),
  ]);
  const { reportPdfUrl, reportHash } = await generateInspectionReport(session, { college, application, evidence });
  session.reportPdfUrl = reportPdfUrl;
  session.reportHash = reportHash;
  session.status = 'Submitted';
  session.submittedAt = new Date();
  await session.save();
  await logAudit(req, { action: 'inspection.report', entityType: 'InspectionSession', entityId: session._id, after: { reportHash } });
  return ok(res, { reportPdfUrl, reportHash });
});

// College uploads the self-walkthrough recording (session-internal).
export const uploadWalkthroughVideo = asyncHandler(async (req, res) => {
  const session = await InspectionSession.findById(req.params.sessionId);
  if (!session) throw notFound('Inspection session not found');
  if (!req.file) throw badRequest('A video file is required');
  const stored = saveBuffer(req.file.buffer, { folder: `videos/${session._id}`, mimeType: req.file.mimetype, originalName: req.file.originalname || 'walkthrough.webm' });
  if (req.body.summaryCounts) {
    try {
      session.summaryCounts = typeof req.body.summaryCounts === 'string' ? JSON.parse(req.body.summaryCounts) : req.body.summaryCounts;
    } catch { /* ignore */ }
  }
  session.video = { storageKey: stored.storageKey, fileUrl: stored.fileUrl, mimeType: stored.mimeType, sizeBytes: stored.sizeBytes, durationSec: Number(req.body.durationSec) || undefined, uploadedAt: new Date() };
  if (!session.endedAt) session.endedAt = new Date();
  await InspectionEvidence.create({
    sessionId: session._id, applicationId: session.applicationId, collegeId: session.collegeId,
    uploadedBy: req.user._id, type: 'video', fileUrl: stored.fileUrl, storageKey: stored.storageKey,
    mimeType: stored.mimeType, sizeBytes: stored.sizeBytes, sha256: stored.sha256, capturedAt: new Date(),
    remarks: 'Self-walkthrough recording',
  });
  await session.save();
  await logAudit(req, { action: 'inspection.video', entityType: 'InspectionSession', entityId: session._id });
  return ok(res, { sessionId: session._id, status: session.status, video: session.video });
});

// ── AI analysis → produces findings → AI Inspection → AI + Observer ─────────
export const analyzeInspection = asyncHandler(async (req, res) => {
  const exists = await InspectionSession.findById(req.params.sessionId).select('_id status applicationId');
  if (!exists) throw notFound('Inspection session not found');
  const session = await runAiAnalysis(req.params.sessionId);

  // Demo walkthroughs play a sample clip in the browser rather than recording a
  // file — reference that same clip so the observer can replay the walkthrough.
  if (session.mode === 'Demo' && !session.video?.fileUrl) {
    session.video = {
      fileUrl: '/videos/demo-inspection.mp4',
      mimeType: 'video/mp4',
      uploadedAt: new Date(),
    };
    await session.save();
  }

  const application = await Application.findById(session.applicationId);
  let findingCount = 0;
  if (application) {
    findingCount = await buildFindingsFromSession(application, session);
    if (application.status === STATUS.AI_INSPECTION) {
      await transitionApplication({
        application,
        toStatus: STATUS.AI_OBSERVER,
        action: 'AI_FINDINGS_READY',
        actorRole: req.user.role,
        actorId: req.user._id,
        reason: `AI findings ready (${findingCount}) — observer verification`,
      });
      await notifyEvent(application, {
        type: 'ai_findings_ready',
        staffRoles: ['observer'],
        staffMessage: 'AI findings are ready for your verification.',
      });
    }
  }
  await logAudit(req, { action: 'inspection.analyze', entityType: 'InspectionSession', entityId: session._id, after: { score: session.score, verdict: session.verdict, findings: findingCount } });
  return ok(res, {
    sessionId: session._id, status: session.status, score: session.score, verdict: session.verdict,
    findings: findingCount, applicationStatus: application?.status,
    aiAnalysis: session.aiAnalysis, aiReport: session.aiReport, checklistResult: session.checklistResult,
  });
});

// ── Virtual observer remote sign-off (online self-walkthrough modality) ─────
export const observerReviewInspection = asyncHandler(async (req, res) => {
  const { decision, remarks, ownVerdict, agreesWithAi, sectionSignoffs } = req.body;
  const session = await InspectionSession.findById(req.params.sessionId);
  if (!session) throw notFound('Inspection session not found');
  session.observerReview = {
    decision: decision || null,
    remarks,
    ownVerdict: ownVerdict || null,
    agreesWithAi: agreesWithAi ?? null,
    sectionSignoffs: Array.isArray(sectionSignoffs) ? sectionSignoffs : (session.observerReview?.sectionSignoffs || []),
    signedBy: req.user._id,
    signedAt: new Date(),
  };
  session.status = decision === 'Rejected' ? 'Rejected' : 'Reviewed';
  await session.save();

  // Observer sign-off completes the AI + Observer stage — advance the case to
  // Assessor Review so the assessors can formalise the report (doc 03 §3).
  const application = await Application.findById(session.applicationId);
  if (application && application.status === STATUS.AI_OBSERVER) {
    await transitionApplication({
      application,
      toStatus: STATUS.ASSESSOR_REVIEW,
      action: 'OBSERVER_SIGNOFF',
      actorRole: req.user.role,
      actorId: req.user._id,
      reason: `Observer sign-off (${decision || 'Reviewed'}) — forwarded to Assessor Review`,
    });
    await notifyEvent(application, {
      type: 'observer_signed_off',
      staffRoles: ['assessor'],
      staffMessage: 'Observer verification complete — the case is ready for Assessor Review.',
    });
  }
  await logAudit(req, { action: 'inspection.observer-review', entityType: 'InspectionSession', entityId: session._id, after: { decision } });
  return ok(res, session);
});

// ── Supervisory review of a completed / analysed session (accept / reject) ───
export const reviewInspection = asyncHandler(async (req, res) => {
  const session = await InspectionSession.findById(req.params.sessionId);
  if (!session) throw notFound('Inspection session not found');
  session.status = req.body.status || 'Reviewed';
  session.reviewedBy = req.user._id;
  session.reviewedAt = new Date();
  session.reviewRemarks = req.body.remarks || session.reviewRemarks;
  await session.save();

  // Assessor acceptance signs off the inspection report and forwards the case
  // from Assessor Review → EC Review (doc 03 §3; action ASSESSOR_SIGN_REPORT).
  let application = null;
  if (session.status === 'Accepted') {
    application = await Application.findById(session.applicationId);
    if (application && application.status === STATUS.ASSESSOR_REVIEW) {
      await transitionApplication({
        application,
        toStatus: STATUS.EC_REVIEW,
        action: 'ASSESSOR_SIGN_REPORT',
        actorRole: req.user.role,
        actorId: req.user._id,
        reason: `Assessor accepted the inspection report (${session.inspectionNo}) — forwarded to EC Review`,
      });
      await notifyEvent(application, {
        type: 'assessor_signed_report',
        staffRoles: ['committee'],
        staffMessage: 'Assessor has signed off the inspection report — the case is ready for EC Review.',
      });
    }
  }

  await logAudit(req, { action: 'inspection.review', entityType: 'InspectionSession', entityId: session._id, after: { status: session.status, applicationStatus: application?.status } });
  return ok(res, session);
});
