// Generates human-readable sequential numbers like INS-2026-0001,
// APP-2026-0001 using an atomic counter collection.
import mongoose from 'mongoose';

const counterSchema = new mongoose.Schema({
  _id: String,
  seq: { type: Number, default: 0 },
});
const Counter = mongoose.models.Counter || mongoose.model('Counter', counterSchema);

export async function nextSequence(prefix, { year = new Date().getFullYear(), pad = 4 } = {}) {
  const key = `${prefix}-${year}`;
  const doc = await Counter.findByIdAndUpdate(
    key,
    { $inc: { seq: 1 } },
    { new: true, upsert: true }
  );
  return `${prefix}-${year}-${String(doc.seq).padStart(pad, '0')}`;
}

export default nextSequence;
