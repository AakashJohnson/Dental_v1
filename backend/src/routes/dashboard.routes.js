import { Router } from 'express';
import { workflowGuidance } from '../controllers/dashboard.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/workflow-guidance', workflowGuidance);

export default router;
