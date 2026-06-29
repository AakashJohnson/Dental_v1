// ── Fee computation (C6 · FR-FEE-1/2) ───────────────────────────────────────
// Resolves the application fee + bank-guarantee figure for a case from the
// FeeSchedule master, honouring the government-college exemption.
import FeeSchedule from '../models/FeeSchedule.js';
import College from '../models/College.js';

export async function computeFee({ workflowKey, intake = 100, course = 'BDS', collegeId } = {}) {
  // Prefer an intake-specific row, else the any-intake row for the workflow.
  const schedule =
    (await FeeSchedule.findOne({ workflowKey, course, intake }).lean()) ||
    (await FeeSchedule.findOne({ workflowKey, course, intake: null }).lean());

  if (!schedule) {
    return { applicationFeeINR: 0, bankGuaranteeLakh: 0, exempt: false, source: 'none', note: 'No fee schedule configured' };
  }

  let exempt = false;
  if (schedule.govtExempt && collegeId) {
    const college = await College.findById(collegeId).select('status name').lean();
    // POC heuristic: a Government college (name carries "Govt"/"Government") is exempt.
    exempt = /govt|government/i.test(college?.name || '');
  }

  return {
    applicationFeeINR: exempt ? 0 : schedule.applicationFeeINR,
    bankGuaranteeLakh: schedule.bankGuaranteeLakh,
    exempt,
    source: 'FeeSchedule',
    scheduleKey: `${workflowKey}-${intake ?? 'any'}`,
  };
}

export default { computeFee };
