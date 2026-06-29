import { badRequest, forbidden } from '../utils/ApiError.js';
import {
  WORKFLOW_TYPES,
  NEW_COLLEGE_WORKFLOWS,
  REGISTERED_COLLEGE_WORKFLOWS,
  SYSTEM_ONLY_WORKFLOWS,
} from '../constants/workflow.js';

// A college counts as REGISTERED / approved once the Council has granted it a
// permission or recognition. Mid-process states (Under Inspection / Deficient)
// still count as "already in the system" for the workflows that allow them.
const REGISTERED_STATUSES = ['Recognised', 'Permitted'];

export function isRegisteredCollege(college) {
  return !!college && REGISTERED_STATUSES.includes(college.status);
}

// Per-workflow allowed college status (for the registered-college workflows).
const ALLOWED_STATUS = {
  [WORKFLOW_TYPES.WORKFLOW_2_INCREASE_BDS_MDS_SEATS]: ['Permitted', 'Recognised'],
  [WORKFLOW_TYPES.WORKFLOW_3_RENEWAL_BDS_MDS]: ['Permitted', 'Recognised'],
  [WORKFLOW_TYPES.WORKFLOW_4_RECOGNITION_BDS_MDS]: ['Permitted', 'Under Inspection', 'Recognised'],
  [WORKFLOW_TYPES.WORKFLOW_5_PRE_PG_INSPECTION]: ['Permitted', 'Recognised'],
  [WORKFLOW_TYPES.WORKFLOW_6_PERIODIC_INSPECTION]: ['Recognised'],
};

// Enforce who may start which workflow (doc 03 §4 · brief §2).
//   WF1   → only a NEW / unregistered applicant.
//   WF2–6 → only a REGISTERED / approved existing college.
//   WF7   → system-created only (never applicant-selectable).
export function assertWorkflowEligibility({ workflowKey, college, isSystem = false }) {
  if (SYSTEM_ONLY_WORKFLOWS.includes(workflowKey)) {
    if (!isSystem) {
      throw forbidden(
        'Compliance Verification (Workflow 7) is created by the system when the Expert Committee asks for compliance — it cannot be started manually.'
      );
    }
    return;
  }

  if (NEW_COLLEGE_WORKFLOWS.includes(workflowKey)) {
    if (isRegisteredCollege(college)) {
      throw badRequest(
        'Establishment of a New College (Workflow 1) is only for new / unregistered applicants. This college is already registered — use a seat-increase, renewal, recognition, pre-PG or periodic workflow instead.'
      );
    }
    return;
  }

  if (REGISTERED_COLLEGE_WORKFLOWS.includes(workflowKey)) {
    if (!college) {
      throw badRequest('This workflow requires selecting the existing registered college.');
    }
    const allowed = ALLOWED_STATUS[workflowKey] || REGISTERED_STATUSES;
    if (!allowed.includes(college.status)) {
      throw badRequest(
        `${college.name} must already hold an existing approval (${allowed.join(' / ')}) before applying for this workflow. Its current status is "${college.status}".`
      );
    }
    return;
  }

  throw badRequest('Unknown workflow type');
}
