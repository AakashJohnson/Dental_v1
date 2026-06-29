import mongoose from 'mongoose';

// ── Fee schedule master (C6 · FR-FEE-1/2 · BR-10) ────────────────────────────
// Computed application/processing fee keyed by workflow + course + intake, plus
// the performance bank-guarantee figure (Reg 10/17/23). Government colleges are
// exempt (fee ₹0). Amounts are POC figures derived from the spec — ASSUMPTION D7,
// editable as master data.
const feeScheduleSchema = new mongoose.Schema(
  {
    workflowKey: { type: String, index: true },
    course: { type: String, default: 'BDS' },
    intake: { type: Number, default: null }, // null = any intake
    applicationFeeINR: { type: Number, default: 0 },
    bankGuaranteeLakh: { type: Number, default: 0 },
    govtExempt: { type: Boolean, default: true }, // govt colleges exempt from fee
    note: String,
  },
  { timestamps: true }
);

feeScheduleSchema.index({ workflowKey: 1, intake: 1 });
export default mongoose.model('FeeSchedule', feeScheduleSchema);
