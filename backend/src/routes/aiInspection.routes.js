import { Router } from 'express';
import { recordFindings, listFindings } from '../controllers/aiInspection.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireCapability } from '../middleware/roles.js';

const router = Router();
router.use(requireAuth);

// AI Inspection (DantaDrishti) capture stage produces findings for the Observer.
router.post('/:applicationId/findings', requireCapability('inspection:capture'), recordFindings);
router.get('/:applicationId/findings', requireCapability('inspection:verify'), listFindings);

export default router;
