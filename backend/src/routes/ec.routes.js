import { Router } from 'express';
import { getReview, recordDecision } from '../controllers/ec.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireCapability } from '../middleware/roles.js';

const router = Router();
router.use(requireAuth);

router.get('/:applicationId/review', requireCapability('ec:decide'), getReview);
router.post('/:applicationId/decision', requireCapability('ec:decide'), recordDecision);

export default router;
