import { Router } from 'express';
import { getReport, recordOverride, signReport } from '../controllers/assessor.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireCapability } from '../middleware/roles.js';

const router = Router();
router.use(requireAuth);

router.get('/:applicationId/report', requireCapability('assessment:sign'), getReport);
router.post('/:applicationId/override', requireCapability('assessment:sign'), recordOverride);
router.post('/:applicationId/sign-report', requireCapability('assessment:sign'), signReport);

export default router;
