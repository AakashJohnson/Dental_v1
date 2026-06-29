import { Router } from 'express';
import { verifyDocument } from '../controllers/document.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';

const router = Router();

router.patch('/:id/verify', requireAuth, requireRole('dci', 'admin', 'university'), verifyDocument);

export default router;
