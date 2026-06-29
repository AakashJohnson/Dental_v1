import mongoose from 'mongoose';

// Structured statutory inspection proforma filled by the institute.
// `data` is keyed by section.key (see config/proforma-spec.js); each section
// holds its field values and table maps. `compliance` caches the last computed
// result from computeProformaCompliance().
const inspectionProformaSchema = new mongoose.Schema(
  {
    proformaNo: { type: String, unique: true, index: true },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', index: true, required: true },
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', index: true },
    filledBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    workflowKey: { type: String, index: true },
    intake: { type: Number, default: 100 },
    status: {
      type: String,
      enum: ['Draft', 'Submitted', 'Verified', 'Rejected'],
      default: 'Draft',
      index: true,
    },
    data: { type: mongoose.Schema.Types.Mixed, default: {} },
    compliance: {
      score: Number,
      verdict: String,
      criticalMissing: Boolean,
      weightMet: Number,
      weightTotal: Number,
      sections: { type: mongoose.Schema.Types.Mixed, default: [] },
      deficiencies: { type: mongoose.Schema.Types.Mixed, default: [] },
      computedAt: Date,
    },
    submittedAt: Date,
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: Date,
    remarks: String,
  },
  { timestamps: true }
);

export default mongoose.model('InspectionProforma', inspectionProformaSchema);
