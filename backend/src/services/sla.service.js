// ── Statutory time-schedule / SLA engine (C2 · FR-WF-5 · FR-APP-5 · BR-02) ──
// Per-state SLA budgets derived from the DCI 2006 time-schedule, plus the
// application-window check. Computes due dates, breach status and days-left for
// a case so dashboards (C10) can surface approaching/breached deadlines.
// Day budgets are POC approximations of the statutory stages — ASSUMPTION (D7-adjacent),
// editable as master data later (the spec gives hard dates; exact per-stage day
// counts are reconstructed here).

// Per-application-status SLA budget (days the case may sit in that state).
import { STATUS, WORKFLOW_TYPES } from '../constants/workflow.js';

export const STATUTORY_SLA_DAYS = {
  [STATUS.SUBMITTED]: 7,
  [STATUS.UNDER_SCRUTINY]: 21,
  [STATUS.INSPECTION_SCHEDULED]: 30,
  [STATUS.AI_INSPECTION]: 2, // 24h/midnight finalisation rule → ~2 days
  [STATUS.AI_OBSERVER]: 3,
  [STATUS.ASSESSOR_REVIEW]: 7,
  [STATUS.EC_REVIEW]: 30,
  [STATUS.DEFICIENCY]: 60, // applicant reply window (≈2 months, schedule stage 4)
  [STATUS.GOVERNMENT_DECISION]: 45,
  [STATUS.LETTER_OF_INTENT]: 30,
  [STATUS.LETTER_OF_PERMISSION]: 15,
};

// Statutory application windows by workflow/course (BDS shown; MDS differs).
// FR-APP-5: submissions outside the window are blocked unless admin-relaxed.
export const APPLICATION_WINDOWS = {
  // month is 0-indexed. BDS: applications 15 Jun – 7 Jul.
  [WORKFLOW_TYPES.WORKFLOW_1_NEW_COLLEGE_FIRST_PG]: { openMonth: 5, openDay: 15, closeMonth: 6, closeDay: 7, label: 'BDS: 15 Jun – 7 Jul' },
  [WORKFLOW_TYPES.WORKFLOW_2_INCREASE_BDS_MDS_SEATS]: { openMonth: 5, openDay: 15, closeMonth: 6, closeDay: 7, label: 'BDS: 15 Jun – 7 Jul' },
  [WORKFLOW_TYPES.WORKFLOW_5_PRE_PG_INSPECTION]: { openMonth: 2, openDay: 1, closeMonth: 3, closeDay: 30, label: 'MDS: 1 Mar – 30 Apr' },
};

function daysBetween(a, b) {
  return Math.round((b - a) / (1000 * 60 * 60 * 24));
}

// When did the application enter its current state? Prefer the last state-history
// entry; fall back to updatedAt.
function enteredCurrentStateAt(application) {
  const hist = application.stateHistory || [];
  const last = hist.length ? hist[hist.length - 1] : null;
  return last?.at ? new Date(last.at) : new Date(application.updatedAt || application.createdAt || Date.now());
}

export function computeSla(application, now = new Date()) {
  const budget = STATUTORY_SLA_DAYS[application.status];
  if (budget == null) {
    return { status: application.status, tracked: false };
  }
  const enteredAt = enteredCurrentStateAt(application);
  const dueAt = new Date(enteredAt.getTime() + budget * 24 * 60 * 60 * 1000);
  const daysLeft = daysBetween(now, dueAt);
  return {
    status: application.status,
    tracked: true,
    enteredAt,
    budgetDays: budget,
    dueAt,
    daysLeft,
    breached: daysLeft < 0,
    approaching: daysLeft >= 0 && daysLeft <= 3,
  };
}

// FR-APP-5 — is `now` inside the statutory application window for this workflow?
export function checkApplicationWindow(workflowKey, now = new Date()) {
  const w = APPLICATION_WINDOWS[workflowKey];
  if (!w) return { hasWindow: false, inWindow: true };
  const year = now.getFullYear();
  const open = new Date(year, w.openMonth, w.openDay, 0, 0, 0);
  const close = new Date(year, w.closeMonth, w.closeDay, 23, 59, 59);
  return { hasWindow: true, inWindow: now >= open && now <= close, window: w, open, close };
}

export default { computeSla, checkApplicationWindow, STATUTORY_SLA_DAYS, APPLICATION_WINDOWS };
