import mongoose from 'mongoose';

const inspectionEventSchema = new mongoose.Schema(
  {
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InspectionSession', index: true },
    eventType: { type: String, enum: ['system', 'detect', 'snapshot', 'warning', 'manual-note'], default: 'detect' },
    requirementKey: String,
    objectClass: String,
    confidence: Number,
    bbox: [{ type: Number }],
    text: String,
    frameTime: Number,
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

export default mongoose.model('InspectionEvent', inspectionEventSchema);
