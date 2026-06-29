import mongoose from 'mongoose';

const regulationSchema = new mongoose.Schema(
  {
    regulationNo: String,
    title: String,
    sectionNo: { type: String, index: true },
    body: String,
    category: { type: String, index: true }, // eligibility, fee, permission, renewal, guarantee, inspection
    sourceDocument: String,
    effectiveFrom: Date,
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('Regulation', regulationSchema);
