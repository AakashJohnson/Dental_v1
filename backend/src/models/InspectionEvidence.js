import mongoose from 'mongoose';

const detectedObjectSchema = new mongoose.Schema(
  { objectClass: String, requirementKey: String, confidence: Number, bbox: [{ type: Number }] },
  { _id: false }
);

const inspectionEvidenceSchema = new mongoose.Schema(
  {
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InspectionSession', index: true },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application' },
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    type: { type: String, enum: ['snapshot', 'video', 'document', 'assessor-note'], default: 'snapshot' },
    fileUrl: String,
    storageKey: String,
    mimeType: String,
    sizeBytes: Number,
    sha256: String,
    capturedAt: Date,
    detectedObjects: [detectedObjectSchema],
    remarks: String,
  },
  { timestamps: true }
);

export default mongoose.model('InspectionEvidence', inspectionEvidenceSchema);
