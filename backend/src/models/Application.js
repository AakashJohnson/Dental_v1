import mongoose from 'mongoose';
import { APPLICATION_STATUS, STATUS, WORKFLOW_KEYS, EC_DECISION_VALUES } from '../constants/workflow.js';

// Re-export so existing importers keep working; the canonical list lives in
// constants/workflow.js (the single source of truth for the state machine).
export { APPLICATION_STATUS };

// Medical-college / hospital geo-compliance verdicts (Reg 6(2)(h)).
export const GEO_COMPLIANCE_STATUS = ['Pending Proof', 'Passed', 'Failed', 'Relaxed'];

// ── Per-line deficiency (B4) ────────────────────────────────────────────────
// Each deficiency carries its own severity, a per-line college response with
// evidence, and a resolved/outstanding state — enabling the WF7 re-verification
// delta (resolved-vs-outstanding) instead of a blanket all-at-once resolve (A1).
const SEVERITY = ['minor', 'major', 'gross', 'integrity'];
const complianceResponseSchema = new mongoose.Schema(
  {
    reply: String,
    evidenceDocId: { type: mongoose.Schema.Types.ObjectId, ref: 'Document' },
    submittedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    submittedAt: { type: Date, default: Date.now },
    // Observer/assessor disposition on re-verification.
    verifiedResolved: { type: Boolean, default: null },
    observation: String,
  },
  { _id: false }
);
const deficiencySchema = new mongoose.Schema(
  {
    code: String,
    clause: String,
    description: String,
    severity: { type: String, enum: SEVERITY, default: 'major' },
    required: mongoose.Schema.Types.Mixed,
    available: mongoose.Schema.Types.Mixed,
    status: { type: String, enum: ['Open', 'Responded', 'Resolved', 'Outstanding'], default: 'Open' },
    raisedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    raisedAt: { type: Date, default: Date.now },
    resolvedAt: Date,
    // Re-verification linkage (WF7): the round in which this item was raised.
    round: { type: Number, default: 1 },
    response: complianceResponseSchema,
  },
  { _id: true }
);

// ── Per-case state history (B1, FR-WF-6) ────────────────────────────────────
const stateHistorySchema = new mongoose.Schema(
  {
    from: String,
    to: String,
    by: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: String,
    reason: String,
    metadata: mongoose.Schema.Types.Mixed,
    at: { type: Date, default: Date.now },
  },
  { _id: false }
);

const applicationSchema = new mongoose.Schema(
  {
    applicationNo: { type: String, unique: true, index: true },
    applicantUserId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', index: true },
    workflowKey: { type: String, enum: WORKFLOW_KEYS, index: true },
    // WF7 (Compliance Verification) links back to the case that raised deficiencies.
    sourceApplicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', index: true },
    purpose: String,
    intakeRequested: Number,
    currentIntake: Number,
    proposedIntake: Number,
    academicYear: String,
    status: { type: String, enum: APPLICATION_STATUS, default: STATUS.DRAFT, index: true },
    submittedAt: Date,
    scrutiny: {
      assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      status: String,
      remarks: String,
      completedAt: Date,
    },
    // Under-Scrutiny clarification loop (applicant replies without leaving the state).
    clarification: {
      requested: { type: Boolean, default: false },
      query: String,
      requestedAt: Date,
      requestedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      reply: String,
      repliedAt: Date,
      deadline: Date,
    },
    fee: {
      amount: Number,
      paymentMode: String,
      transactionId: String,
      paidAt: Date,
      receiptUrl: String,
      status: { type: String, default: 'Pending' },
    },
    deficiencies: [deficiencySchema],
    // WF7 re-verification round counter (incremented each compliance cycle).
    complianceRound: { type: Number, default: 0 },
    stateHistory: [stateHistorySchema],

    // ── AI pre-review (Task 3) ──────────────────────────────────────────────
    // Automated completeness/eligibility screen run by DCI/Admin after the
    // application is submitted and BEFORE a virtual observer can be assigned.
    aiReview: {
      status: { type: String, enum: ['Pending', 'Passed', 'Deficient'], default: 'Pending' },
      score: Number, // 0–100 completeness/compliance score
      findings: { type: mongoose.Schema.Types.Mixed, default: [] }, // [{ key, label, severity, ok, detail }]
      reviewedAt: Date,
      reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      model: String,
    },

    // ── Medical college / hospital attachment + geo-compliance (Task 2) ─────
    // Reg 6(2)(h): attached medical college must be ≤10 km by road, relaxable to
    // 30 km only when the college owns/runs a 100-bed general hospital on campus.
    medicalAttachment: {
      // Anchor (dental college) coordinates + address.
      dentalCollege: { name: String, address: String, lat: Number, lng: Number },
      // Attached medical college / hospital.
      medical: { name: String, address: String, lat: Number, lng: Number },
      roadDistanceKm: Number,
      distanceSource: {
        type: String,
        enum: ['Google Maps', 'Manual', 'Uploaded Proof', 'OpenStreetMap (OSRM)', 'Estimated (no API key)', null],
        default: null,
      },
      proofUrl: String, // uploaded distance proof when no API/manual measurement
      mouValidTill: Date,
      mouSigned: { type: Boolean, default: false },
      hospitalBeds: Number,
      ownCampus100BedHospital: { type: Boolean, default: false },
      // Cached compliance result from geo-compliance.service.js
      compliance: {
        status: { type: String, enum: GEO_COMPLIANCE_STATUS, default: 'Pending Proof' },
        rule: String, // e.g. '≤ 10 km', '≤ 30 km + campus hospital'
        reason: String,
        limitKm: Number,
        evaluatedAt: Date,
      },
    },

    // ── EC decision (C1 · doc03 §7 approval matrix) ────────────────────────
    // Full EC outcome vocabulary, replacing the old binary Recommended/Rejected.
    decision: {
      // EC decision vocabulary (constants/workflow.js EC_DECISIONS).
      outcome: { type: String, enum: [...EC_DECISION_VALUES, null], default: null },
      // Coarse recommendation derived from the decision (used by analytics/UI).
      recommendation: { type: String, enum: ['Recommended', 'Conditional', 'Deficient', 'Rejected', null], default: null },
      rationale: String,
      remarks: String,
      restrainedToSeats: Number, // partial/restrain outcome (e.g. 100 → 50)
      decidedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      decidedAt: Date,
      members: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // ≥2 EC signatories
      riskScore: Number,
      severityBand: String, // none | minor | major | gross | integrity
    },
    // Undertaking captured when EC approves on-undertaking (FR-REV-4).
    undertaking: {
      required: { type: Boolean, default: false },
      text: String,
      signedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      signedAt: Date,
    },
    // Adverse action (§16A / Reg. 11A) + minimal hearing stub (D3).
    adverse: {
      action: { type: String, enum: ['Stoppage of Admissions', 'Withdrawal of Recognition', null], default: null },
      orderedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      orderedAt: Date,
      hearing: {
        offered: { type: Boolean, default: false },
        heldAt: Date,
        remarks: String,
      },
    },
    loi: {
      issuedAt: Date,
      issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      remarks: String,
      conditions: String,
      // Applicant acceptance + performance bank guarantee (doc 03 §2.10).
      accepted: { type: Boolean, default: false },
      acceptedAt: Date,
      // Required guarantee (₹ Lakh) for this workflow, stamped when the LOI issues.
      requiredBankGuaranteeLakh: Number,
      bankGuaranteeLakh: Number,
      bankGuaranteeRef: String,
      bankGuaranteeValidTill: Date,
      bankGuaranteeVerified: { type: Boolean, default: false },
    },
    permission: { issuedAt: Date, issuedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' }, validTill: Date, remarks: String, grantedSeats: Number, verificationId: String },
  },
  { timestamps: true }
);

export default mongoose.model('Application', applicationSchema);
