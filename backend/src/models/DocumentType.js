import mongoose from 'mongoose';

const documentTypeSchema = new mongoose.Schema(
  {
    familyId: { type: mongoose.Schema.Types.ObjectId, ref: 'DocumentFamily', index: true },
    name: { type: String, required: true },
    requiredForWorkflows: [{ type: String }],
    requiredForIntake: [{ type: Number }],
    clause: String,
    isMandatory: { type: Boolean, default: true },
    allowedMimeTypes: [{ type: String }],
    maxSizeMb: { type: Number, default: 15 },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('DocumentType', documentTypeSchema);
