import { Router } from 'express';
import {
  createInspection,
  allocateInspection,
  assignTeam,
  approveSchedule,
  getAssignment,
  getRoster,
  listInspections,
  getInspection,
  startInspection,
  addEvents,
  uploadEvidence,
  updateCounts,
  completeInspection,
  generateReport,
  uploadWalkthroughVideo,
  analyzeInspection,
  observerReviewInspection,
  reviewInspection,
} from '../controllers/inspection.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole, requireCapability } from '../middleware/roles.js';
import { uploadEvidence as uploadEvidenceFile, uploadVideo } from '../middleware/upload.js';

const router = Router();

router.use(requireAuth);

const CAPTURE = ['inspector', 'assessor', 'admin', 'dci'];

router.get('/', listInspections);

// Scheduling + team assignment (Case Officer / DCI).
router.post('/', requireCapability('inspection:schedule'), createInspection);
// Online modality: allocate a virtual observer + open a self-walkthrough window.
router.post('/allocate', requireCapability('inspection:schedule'), allocateInspection);
router.post('/:applicationId/assign-team', requireCapability('inspection:schedule'), assignTeam);
router.post('/:applicationId/approve-schedule', requireCapability('inspection:schedule'), approveSchedule);
router.get('/:applicationId/assignment', getAssignment);

// Inspection panel roster (real assessor/observer users for team assignment).
router.get('/roster', requireCapability('inspection:schedule'), getRoster);

router.get('/:sessionId', getInspection);

// On-site capture (Assessors / field staff).
router.patch('/:sessionId/start', requireCapability('inspection:capture'), startInspection);
router.post('/:sessionId/events', requireRole(...CAPTURE), addEvents);
router.post('/:sessionId/evidence', requireRole(...CAPTURE), uploadEvidenceFile, uploadEvidence);
router.patch('/:sessionId/counts', requireRole(...CAPTURE), updateCounts);
router.post('/:sessionId/video', requireRole(...CAPTURE), uploadVideo, uploadWalkthroughVideo);
router.post('/:sessionId/analyze', requireRole(...CAPTURE), analyzeInspection);
router.patch('/:sessionId/complete', requireRole(...CAPTURE), completeInspection);
router.post('/:sessionId/report', requireRole(...CAPTURE), generateReport);

// Remote sign-off (observer) + supervisory review of a session.
router.patch('/:sessionId/observer-review', requireCapability('inspection:verify'), observerReviewInspection);
router.patch('/:sessionId/review', requireCapability('assessment:sign'), reviewInspection);

export default router;
