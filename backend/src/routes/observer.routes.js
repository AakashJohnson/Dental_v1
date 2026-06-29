import { Router } from 'express';
import { listFindings, verifyFinding, signoff } from '../controllers/observer.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireCapability } from '../middleware/roles.js';

const router = Router();
router.use(requireAuth);

router.get('/:applicationId/findings', requireCapability('inspection:verify'), listFindings);
router.post('/:applicationId/verify-finding', requireCapability('inspection:verify'), verifyFinding);
router.post('/:applicationId/signoff', requireCapability('inspection:verify'), signoff);

export default router;
