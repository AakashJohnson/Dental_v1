import mongoose from 'mongoose';

// ── Versioned NormSet / NormRule master data (B2 · FR-CRE-2 · FR-MDM-1/3) ────
// The single source of truth for every statutory "required" value, keyed by
// (regulationVersion, course, intake, purpose) and effective-dated. Replaces the
// flat EquipmentRequirement.min and the hard-coded DCI_MINIMUMS so norms can be
// versioned and edited as master data without code changes (doc 06 §1, A4).
//
// A NormRule mirrors the proforma rule shape (doc 06 §2): a typed, weighted,
// optionally-gating requirement that the compliance engine evaluates.
const NORM_TYPES = ['count', 'numeric', 'boolean', 'validity_date', 'ratio', 'presence', 'cross_entity'];

const normRuleSchema = new mongoose.Schema(
  {
    key: { type: String, required: true }, // e.g. 'dental_chair', 'hospital_bed', 'new_patients_day'
    label: String,
    clause: String,
    type: { type: String, enum: NORM_TYPES, default: 'count' },
    requiredValue: mongoose.Schema.Types.Mixed, // number | boolean | { pct } | true(presence)
    severity: { type: String, enum: ['minor', 'major', 'gross', 'integrity'], default: 'major' },
    gating: { type: Boolean, default: false }, // failing blocks progression (e.g. affiliation expiry)
    detectKey: String, // detection requirementKey this rule can be cross-checked against
  },
  { _id: false }
);

const normSetSchema = new mongoose.Schema(
  {
    key: { type: String, unique: true, index: true }, // e.g. 'BDS-100-Starting'
    regulationVersion: { type: String, default: 'DCI-2006' },
    course: { type: String, default: 'BDS' }, // BDS | MDS | Para-Dental
    intake: { type: Number, required: true }, // 50 | 100 | …
    purpose: { type: String, default: 'Starting' }, // Starting | Increase | Renewal | Recognition | Periodic
    effectiveFrom: { type: Date, default: () => new Date('2006-01-01') },
    effectiveTo: { type: Date, default: null },
    isActive: { type: Boolean, default: true },
    rules: [normRuleSchema],
  },
  { timestamps: true }
);

export const NORM_RULE_TYPES = NORM_TYPES;
export default mongoose.model('NormSet', normSetSchema);
