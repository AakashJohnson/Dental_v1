import { Router } from 'express';
import { home } from '../controllers/public.controller.js';
import {
  listDocumentFamilies,
  listEquipmentRequirements,
  listRegulations,
  listEligibilityRules,
  listGuaranteeRules,
  approvalProcess,
  inspectionAbout,
} from '../controllers/masterdata.controller.js';
import { kpis, stateDistribution } from '../controllers/analytics.controller.js';

const router = Router();

// Aggregated landing payload
router.get('/public/home', home);

// Analytics
router.get('/analytics/kpis', kpis);
router.get('/analytics/state-distribution', stateDistribution);

// Master data (public read)
router.get('/document-families', listDocumentFamilies);
router.get('/equipment-requirements', listEquipmentRequirements);
router.get('/regulations', listRegulations);
router.get('/eligibility-rules', listEligibilityRules);
router.get('/guarantee-rules', listGuaranteeRules);
router.get('/approval-process', approvalProcess);
router.get('/inspection/about', inspectionAbout);

export default router;
