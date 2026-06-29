import mongoose from 'mongoose';

const findingSchema = new mongoose.Schema(
  { rule: String, status: String, message: String, clause: String },
  { _id: false }
);

const documentSchema = new mongoose.Schema(
  {
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', index: true },
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College' },
    uploadedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    familyId: { type: mongoose.Schema.Types.ObjectId, ref: 'DocumentFamily' },
    documentTypeId: { type: mongoose.Schema.Types.ObjectId, ref: 'DocumentType' },
    originalName: String,
    storageKey: String,
    fileUrl: String,
    mimeType: String,
    sizeBytes: Number,
    sha256: { type: String, index: true },
    virusScanStatus: { type: String, enum: ['Pending', 'Clean', 'Infected', 'Failed'], default: 'Pending' },
    ocrStatus: { type: String, enum: ['Pending', 'Completed', 'Failed', 'Skipped'], default: 'Pending' },
    ocrText: String,
    validationStatus: { type: String, enum: ['Pending', 'Valid', 'Invalid', 'Needs Review'], default: 'Pending' },
    validationFindings: [findingSchema],
    status: { type: String, enum: ['Uploaded', 'Verified', 'Rejected', 'ReuploadRequired'], default: 'Uploaded' },
    remarks: String,
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model('Document', documentSchema);
