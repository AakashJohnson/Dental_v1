import { Router } from 'express';
import {
  listColleges,
  getCollege,
  createCollege,
  updateCollege,
  deleteCollege,
  collegeInspections,
  collegeApplications,
} from '../controllers/college.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';

const router = Router();

router.get('/', listColleges);
router.get('/:id', getCollege);

router.post('/', requireAuth, requireRole('admin', 'dci'), createCollege);
router.patch('/:id', requireAuth, requireRole('admin', 'dci', 'college'), updateCollege);
router.delete('/:id', requireAuth, requireRole('admin'), deleteCollege);

router.get('/:id/inspections', requireAuth, requireRole('admin', 'dci', 'college', 'inspector'), collegeInspections);
router.get('/:id/applications', requireAuth, requireRole('admin', 'dci', 'college'), collegeApplications);

export default router;
