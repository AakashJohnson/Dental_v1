import mongoose from 'mongoose';

export const COLLEGE_STATUS = [
  'Recognised',
  'Permitted',
  'Under Inspection',
  'Deficient',
  'Suspended',
];

const collegeSchema = new mongoose.Schema(
  {
    collegeCode: { type: String, unique: true, sparse: true },
    name: { type: String, required: true, trim: true, index: true },
    city: { type: String, index: true },
    district: String,
    state: { type: String, index: true },
    address: String,
    pincode: String,
    geoLocation: { lat: Number, lng: Number },
    grade: { type: String, enum: ['A', 'B', 'C', 'D', null], default: null },
    intake: Number,
    chairs: Number,
    beds: Number,
    establishedYear: Number,
    status: { type: String, enum: COLLEGE_STATUS, default: 'Permitted', index: true },
    // POC mock-detection scenario (C4): 'clean' passes, 'deficient' drives the WF7 loop.
    detectionScenario: { type: String, enum: ['clean', 'deficient'], default: 'clean' },
    programs: [{ type: String }],
    recognitionValidTill: Date,
    universityName: String,
    website: String,
    contactEmail: String,
    contactPhone: String,
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: true }
);

collegeSchema.index({ name: 'text', city: 'text', state: 'text' });

export default mongoose.model('College', collegeSchema);
