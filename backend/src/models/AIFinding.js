import mongoose from 'mongoose';

export const FINDING_STATUS = ['PENDING_OBSERVER_REVIEW', 'ACCEPTED', 'FLAGGED', 'OVERRIDDEN'];
export const OBSERVER_VERDICT = ['ACCEPTED', 'FLAGGED', 'OVERRIDDEN'];

// One AI finding produced during the AI Inspection stage. Each finding MUST be
// dispositioned by the Observer (accept / flag / override) before the application
// can move AI + Observer → Assessor Review (doc 03 §2.6, FR-AI-11).
const aiFindingSchema = new mongoose.Schema(
  {
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', index: true },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: 'InspectionSession', index: true },
    section: String, // e.g. 'Clinics', 'Hospital', 'Faculty'
    item: String, // e.g. 'Dental chairs'
    aiVerdict: String, // e.g. 'Compliant' / 'Deficient' / 'Count: 8'
    confidence: { type: Number, default: 0 }, // 0..1
    lowConfidence: { type: Boolean, default: false }, // requires human determination
    evidenceRefs: [{ type: mongoose.Schema.Types.ObjectId, ref: 'InspectionEvidence' }],
    riskImpact: { type: String, enum: ['none', 'minor', 'major', 'gross', 'integrity'], default: 'minor' },
    // Evidence integrity (geo/time/hash) — quarantined findings need recapture.
    integrityFlag: { type: Boolean, default: false },
    quarantined: { type: Boolean, default: false },

    status: { type: String, enum: FINDING_STATUS, default: 'PENDING_OBSERVER_REVIEW', index: true },
    observerVerdict: { type: String, enum: [...OBSERVER_VERDICT, null], default: null },
    exceptionReason: String,
    notes: String,
    verifiedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    verifiedAt: Date,
  },
  { timestamps: true }
);

export default mongoose.model('AIFinding', aiFindingSchema);
