import { Router } from 'express';
import { listWorkflows, getWorkflow } from '../controllers/workflow.controller.js';

const router = Router();
router.get('/', listWorkflows);
router.get('/:key', getWorkflow);
export default router;
