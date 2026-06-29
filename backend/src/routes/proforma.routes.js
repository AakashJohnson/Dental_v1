import { Router } from 'express';
import {
  getSpec,
  getByApplication,
  saveSection,
  submitProforma,
  demoFillProforma,
  verifyProforma,
  getCompliance,
} from '../controllers/proforma.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';

const router = Router();

// Spec is public-ish but keep behind auth for consistency with the dashboard.
router.get('/spec', requireAuth, getSpec);
router.get('/by-application/:applicationId', requireAuth, getByApplication);
router.patch('/:id/section', requireAuth, saveSection);
router.post('/:id/submit', requireAuth, submitProforma);
router.post('/:id/demo-fill', requireAuth, demoFillProforma);
router.get('/:id/compliance', requireAuth, getCompliance);
router.patch('/:id/verify', requireAuth, requireRole('dci', 'admin', 'university'), verifyProforma);

export default router;
