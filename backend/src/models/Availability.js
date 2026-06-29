import mongoose from 'mongoose';

// Assessor / Observer availability windows. Backs the date-aware team assignment
// at Inspection Scheduled (doc 03 §2.4 — "assessor availability; observer
// availability"). One document per user; `ranges` are the dates they are free.
const rangeSchema = new mongoose.Schema({ from: Date, to: Date }, { _id: false });

const availabilitySchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true, unique: true },
    role: String, // 'assessor' | 'observer'
    ranges: [rangeSchema],
  },
  { timestamps: true }
);

// True if [from,to] (or a single day `from`) fits within any availability range.
availabilitySchema.methods.covers = function covers(from, to) {
  const start = new Date(from);
  const end = to ? new Date(to) : start;
  return (this.ranges || []).some((r) => new Date(r.from) <= start && new Date(r.to) >= end);
};

export default mongoose.model('Availability', availabilitySchema);
