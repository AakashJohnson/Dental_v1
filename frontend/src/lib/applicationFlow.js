// Canonical end-to-end application lifecycle — the single source of truth for
// the visual pipeline shown on the application case-file. It mirrors the
// backend canonical 13-state machine (backend/src/constants/workflow.js) and
// folds the AI-inspection + observer sub-flow into the AI milestones.
//
//   Draft → Submitted → Under Scrutiny → Inspection Scheduled
//        → AI Inspection → AI + Observer → Assessor Review → EC Review
//        → (Deficiency ⇄ back to Inspection Scheduled) / Government Decision
//        → Letter of Intent → Letter of Permission → Approved
//   (Rejected / Withdrawn / Stopped are terminal off-ramps.)

export const APPLICATION_FLOW = [
  {
    key: 'draft',
    label: 'Draft',
    icon: 'FileText',
    statuses: ['Draft'],
    desc: 'Applicant prepares the application.',
  },
  {
    key: 'submitted',
    label: 'Submitted',
    icon: 'Send',
    statuses: ['Submitted'],
    desc: 'Fee paid + all mandatory documents uploaded — application reaches the Government.',
  },
  {
    key: 'scrutiny',
    label: 'Under Scrutiny',
    icon: 'SearchCheck',
    statuses: ['Under Scrutiny'],
    desc: 'The Council runs technical scrutiny; clarifications loop back to the applicant.',
  },
  {
    key: 'inspection-scheduled',
    label: 'Inspection Scheduled',
    icon: 'CalendarClock',
    statuses: ['Inspection Scheduled', 'Deficiency'],
    // Deficiency re-enters here for a re-verification assessment (WF7).
    loopStatuses: ['Deficiency'],
    desc: '≥2 assessors + an observer are assigned and the schedule is approved.',
  },
  {
    key: 'ai-inspection',
    label: 'AI Inspection',
    icon: 'ScanEye',
    ai: true,
    statuses: ['AI Inspection', 'AI + Observer'],
    desc: 'AI captures and scores the walkthrough; the observer verifies every finding.',
    subSteps: [
      { label: 'AI capture & scoring', icon: 'Bot', status: 'AI Inspection' },
      { label: 'Observer verification', icon: 'Eye', status: 'AI + Observer' },
    ],
  },
  {
    key: 'assessor',
    label: 'Assessor Review',
    icon: 'ClipboardCheck',
    statuses: ['Assessor Review'],
    desc: 'Two assessors assemble and dual-sign the Joint Assessment Report.',
  },
  {
    key: 'ec',
    label: 'EC Review',
    icon: 'Gavel',
    statuses: ['EC Review'],
    desc: 'The Expert Committee records its decision from the standard vocabulary.',
  },
  {
    key: 'awaiting-govt',
    label: 'Govt Decision',
    icon: 'Landmark',
    statuses: ['Government Decision'],
    desc: 'EC recommended — the file is with the Central Government for the Letter of Intent.',
  },
  {
    key: 'loi',
    label: 'Letter of Intent',
    icon: 'FileSignature',
    statuses: ['Letter of Intent'],
    desc: 'The Central Government issues the Letter of Intent; the applicant accepts + furnishes the bank guarantee.',
  },
  {
    key: 'permission',
    label: 'Letter of Permission',
    icon: 'Stamp',
    statuses: ['Letter of Permission'],
    desc: 'The Letter of Permission is granted on the performance bank guarantee.',
  },
  {
    key: 'approved',
    label: 'Approved',
    icon: 'BadgeCheck',
    statuses: ['Approved'],
    desc: 'Final permission granted to the college.',
  },
];

export const LOOP_STATUSES = ['Deficiency'];

// Map any application status onto the canonical flow.
export function flowPosition(status) {
  if (status === 'Rejected' || status === 'Withdrawn' || status === 'Stopped') {
    return { index: -1, rejected: true, approved: false, inLoop: false, adverse: status !== 'Rejected' };
  }
  // Issuance milestones complete their own node and advance the active pointer
  // to the NEXT pending stage, so the pipeline visibly moves forward:
  //   Letter of Intent  → LoI node done (green), Letter of Permission active.
  //   Letter of Permission → LoP node done (green), Approved active.
  if (status === 'Letter of Intent') {
    const loiIndex = APPLICATION_FLOW.findIndex((node) => node.statuses.includes('Letter of Intent'));
    return { index: loiIndex + 1, rejected: false, approved: false, inLoop: false };
  }
  if (status === 'Letter of Permission') {
    return { index: APPLICATION_FLOW.length - 1, rejected: false, approved: false, inLoop: false };
  }
  const index = APPLICATION_FLOW.findIndex((node) => node.statuses.includes(status));
  return {
    index,
    rejected: false,
    approved: status === 'Approved',
    inLoop: LOOP_STATUSES.includes(status),
  };
}
