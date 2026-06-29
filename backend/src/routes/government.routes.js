import { Router } from 'express';
import { recordDecision, acceptLoi, issueLop } from '../controllers/government.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole, requireCapability } from '../middleware/roles.js';

const router = Router();
router.use(requireAuth);

router.post('/:applicationId/decision', requireCapability('govt:decide'), recordDecision);
// LOI acceptance + bank guarantee is the applicant's action.
router.post('/:applicationId/loi', requireRole('applicant', 'college', 'consultant', 'admin'), acceptLoi);
router.post('/:applicationId/lop', requireCapability('govt:decide'), issueLop);

export default router;
