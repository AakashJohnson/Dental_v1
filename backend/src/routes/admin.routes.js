import { Router } from 'express';
import {
  dashboard,
  listUsers,
  setUserStatus,
  auditLogs,
  upsertWorkflow,
  upsertEquipment,
  upsertRegulation,
  upsertDocumentType,
  cleanupAllApplicationData,
} from '../controllers/admin.controller.js';
import { requireAuth } from '../middleware/auth.js';
import { requireRole } from '../middleware/roles.js';

const router = Router();

router.use(requireAuth, requireRole('admin'));

router.get('/dashboard', dashboard);
router.get('/users', listUsers);
router.patch('/users/:id/status', setUserStatus);
router.get('/audit-logs', auditLogs);

router.post('/master/workflows', upsertWorkflow);
router.post('/master/equipment-requirements', upsertEquipment);
router.post('/master/regulations', upsertRegulation);
router.post('/master/document-types', upsertDocumentType);

router.delete('/cleanup', cleanupAllApplicationData);

export default router;
