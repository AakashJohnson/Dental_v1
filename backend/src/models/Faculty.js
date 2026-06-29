import mongoose from 'mongoose';

// ── National Faculty master (C8 · A7 · doc 05) ───────────────────────────────
// A faculty is a single national entity (keyed by DCI Faculty ID / synthetic
// Aadhaar) so the same person shown at two colleges is detectable ("ghost
// faculty"). For the POC the identifiers are SYNTHETIC (mock:true) — no real PII
// (decision D5). Appointments are per-college.
const appointmentSchema = new mongoose.Schema(
  {
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College' },
    department: String,
    designation: String, // Professor | Reader | Lecturer | Tutor
    joinedAt: Date,
    relievedAt: Date,
    noticePeriod: { type: Boolean, default: false },
  },
  { _id: false }
);

const facultySchema = new mongoose.Schema(
  {
    dciFacultyId: { type: String, unique: true, index: true },
    aadhaarHash: String, // synthetic, mock
    name: { type: String, required: true },
    specialty: String,
    appointments: [appointmentSchema],
    mock: { type: Boolean, default: true }, // POC — synthetic identity
  },
  { timestamps: true }
);

export default mongoose.model('Faculty', facultySchema);
