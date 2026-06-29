import mongoose from 'mongoose';

const documentFamilySchema = new mongoose.Schema(
  {
    family: { type: String, required: true },
    clause: String,
    description: String,
    count: Number,
    order: { type: Number, default: 0 },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('DocumentFamily', documentFamilySchema);
