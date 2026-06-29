import { Router } from 'express';
import {
  createApplication,
  listApplications,
  getApplication,
  applicationSummary,
  updateApplication,
  submitApplication,
  requestClarification,
  replyClarification,
  updateApplicationStatus,
  submissionReadiness,
  slaStatus,
  feeQuote,
  generateCertificate,
  generateLoiCertificate,
  geocode,
  measureDistance,
  recordPayment,
  runAiReview,
  saveMedicalAttachment,
  getGeoCompliance,
} from '../controllers/application.controller.js';
import { uploadApplicationDocument, uploadApplicationDocumentsBulk, demoFillDocuments, listApplicationDocuments } from '../controllers/document.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole, requireCapability } from '../middleware/roles.js';
import { uploadDocument, uploadDocuments } from '../middleware/upload.js';

const router = Router();

router.use(requireAuth);

router.post('/', requireCapability('application:create'), createApplication);
router.get('/', listApplications);
router.get('/geocode', geocode);
router.post('/measure-distance', measureDistance);
router.get('/:id', getApplication);
router.get('/:id/summary', applicationSummary);
router.patch('/:id', updateApplication);
router.get('/:id/readiness', submissionReadiness);
router.get('/:id/sla', slaStatus);
router.get('/:id/fee-quote', feeQuote);
router.get('/:id/certificate', generateCertificate);
router.get('/:id/loi-letter', generateLoiCertificate);
router.post('/:id/payment', requireRole('applicant', 'college', 'consultant', 'admin'), recordPayment);
router.post('/:id/submit', requireCapability('application:submit'), submitApplication);

// Generic guarded status transition (e.g. Scrutiny pass → Inspection Scheduled).
// Edge + actor-role validation happens inside transitionApplication.
router.patch('/:id/status', updateApplicationStatus);

// Under-Scrutiny clarification loop.
router.post('/:id/clarification', requireCapability('scrutiny:perform'), requestClarification);
router.post('/:id/clarification/reply', requireRole('applicant', 'college', 'consultant', 'admin'), replyClarification);

// AI completeness screen (not a workflow state); geo-compliance.
router.post('/:id/ai-review', requireRole('scrutiny_officer', 'dci', 'admin'), runAiReview);
router.put('/:id/medical-attachment', requireRole('applicant', 'college', 'consultant', 'dci', 'admin'), saveMedicalAttachment);
router.get('/:id/geo-compliance', getGeoCompliance);

// Documents nested under an application.
router.post('/:applicationId/documents', requireRole('applicant', 'college', 'consultant', 'admin'), uploadDocument, uploadApplicationDocument);
router.post('/:applicationId/documents/bulk', requireRole('applicant', 'college', 'consultant', 'admin'), uploadDocuments, uploadApplicationDocumentsBulk);
router.post('/:applicationId/documents/demo-fill', requireRole('applicant', 'college', 'consultant', 'admin'), demoFillDocuments);
router.get('/:applicationId/documents', listApplicationDocuments);

export default router;
