import { Router } from 'express';
import {
  issueDeficiency,
  reopenWindow,
  getCompliance,
  submitCompliance,
  validateCompliance,
  triggerReverification,
  complianceBacklog,
} from '../controllers/compliance.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole, requireCapability } from '../middleware/roles.js';

const router = Router();
router.use(requireAuth);

// Deficiency issuance + authorized window reopen.
router.post('/deficiency/:applicationId/issue', requireCapability('deficiency:raise'), issueDeficiency);
// Reopening a rejected/adverse case is restricted to DCI Admin / Government.
router.post('/deficiency/:applicationId/reopen-window', requireRole('dci', 'govt', 'admin'), reopenWindow);

// Compliance backlog (must precede the :applicationId route).
router.get('/compliance/backlog', requireCapability('compliance:verify'), complianceBacklog);

// Per-case compliance loop.
router.get('/compliance/:applicationId', requireCapability('compliance:verify'), getCompliance);
router.post('/compliance/:applicationId/submit', requireCapability('compliance:respond'), submitCompliance);
router.post('/compliance/:applicationId/validate', requireCapability('compliance:verify'), validateCompliance);
router.post('/compliance/:applicationId/trigger-reverification', requireCapability('compliance:verify'), triggerReverification);

export default router;
