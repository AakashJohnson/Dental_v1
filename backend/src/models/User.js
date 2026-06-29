import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

// ── Roles (B5 · doc 04) ──────────────────────────────────────────────────────
// The original 10 platform roles PLUS the 4 spec roles that were missing
// (consultant, case_officer, scrutiny_officer, compliance_officer). Existing
// roles are retained (not renamed) so seeded users, route guards and the 28 UI
// files stay stable; SPEC_ROLE_MAP documents the doc-04 correspondence.
export const ROLES = [
  'applicant',
  'college',
  'consultant',        // NEW — delegated agent (doc 04 §1.2)
  'inspector',
  'assessor',
  'observer',
  'case_officer',      // NEW — secretariat scheduling/assignment owner (doc 04 §1.3)
  'scrutiny_officer',  // NEW — technical scrutiny (doc 04 §1.4)
  'compliance_officer',// NEW — WF7 / deficiency backlog owner (doc 04 §1.12)
  'dci',
  'committee',
  'govt',
  'university',
  'admin',
];

// doc-04 canonical role → implementation role(s).
export const SPEC_ROLE_MAP = {
  Applicant: ['applicant', 'college', 'university'],
  Consultant: ['consultant'],
  'Case Officer': ['case_officer'],
  'Scrutiny Officer': ['scrutiny_officer'],
  'Assessor / Inspector': ['assessor', 'inspector'],
  Observer: ['observer'],
  'Expert Committee': ['committee'],
  'Government Authority': ['govt'],
  'Compliance Officer': ['compliance_officer'],
  'Super Admin': ['admin', 'dci'],
  'System Administrator': ['admin'],
};

const userSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    mobile: { type: String, trim: true },
    passwordHash: { type: String, required: true, select: false },
    role: { type: String, enum: ROLES, default: 'applicant', index: true },
    organizationName: String,
    designation: String,
    state: String,
    district: String,
    // ── Assessor/Observer assignment attributes (B5 · FR-IAM-4 · doc 04) ────
    specialty: String, // e.g. 'Prosthodontics' — for specialty-matched assignment
    region: String, //     region for regional COI exclusion
    conflictColleges: [{ type: mongoose.Schema.Types.ObjectId, ref: 'College' }], // declared COI
    // Consultant delegation: institutions this consultant may act for.
    delegatedColleges: [{ type: mongoose.Schema.Types.ObjectId, ref: 'College' }],
    isActive: { type: Boolean, default: true },
    lastLoginAt: Date,
  },
  { timestamps: true }
);

userSchema.methods.setPassword = async function setPassword(plain) {
  this.passwordHash = await bcrypt.hash(plain, 10);
};

userSchema.methods.comparePassword = function comparePassword(plain) {
  return bcrypt.compare(plain, this.passwordHash);
};

userSchema.methods.toSafeJSON = function toSafeJSON() {
  const obj = this.toObject();
  delete obj.passwordHash;
  return obj;
};

export default mongoose.model('User', userSchema);
