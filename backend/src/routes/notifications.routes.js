import { Router } from 'express';
import { getNotifications, markNotificationsRead } from '../controllers/dashboard.controller.js';
import { requireAuth } from '../middleware/auth.js';

const router = Router();
router.use(requireAuth);

router.get('/', getNotifications);
router.post('/read', markNotificationsRead);

export default router;
