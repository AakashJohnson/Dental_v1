import mongoose from 'mongoose';

// COI declaration captured per assigned team member before a schedule is confirmed.
const coiSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: String, // 'assessor' | 'observer'
    declared: { type: Boolean, default: false },
    hasConflict: { type: Boolean, default: false },
    conflictReason: String,
  },
  { _id: false }
);

const scheduleDaySchema = new mongoose.Schema(
  { date: Date, scope: String },
  { _id: false }
);

// Inspection team + multi-day schedule for an application. Subsumes the
// InspectionSchedule + COIDeclaration concepts. The `gates` block is the
// machine-checkable precondition set for Inspection Scheduled → AI Inspection
// (doc 03 §2.4): ≥2 assessors + 1 observer + availability + COI clear +
// Case-Officer schedule approval.
const inspectionAssignmentSchema = new mongoose.Schema(
  {
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', index: true, unique: true },
    assessors: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }], // ≥2 required
    observer: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    schedule: [scheduleDaySchema],
    visitCredentials: String,
    coiDeclarations: [coiSchema],
    caseOfficerApproved: { type: Boolean, default: false },
    approvedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    approvedAt: Date,
    // Re-verification (WF7): re-checks only outstanding / previously deficient items.
    reverification: { type: Boolean, default: false },
  },
  { timestamps: true }
);

// Computed gate flags — used by the engine to allow the AI Inspection start.
inspectionAssignmentSchema.methods.gateStatus = function gateStatus() {
  const teamComplete = (this.assessors?.length || 0) >= 2 && !!this.observer;
  const coiClear =
    this.coiDeclarations?.length >= (this.assessors?.length || 0) + (this.observer ? 1 : 0) &&
    this.coiDeclarations.every((c) => c.declared && !c.hasConflict);
  const scheduled = (this.schedule?.length || 0) >= 1;
  const caseOfficerApproved = !!this.caseOfficerApproved;
  // Visit credentials must be generated before the team can start the visit (doc 03 §2.4).
  const credentialsIssued = !!this.visitCredentials;
  return {
    teamComplete,
    coiClear,
    scheduled,
    caseOfficerApproved,
    credentialsIssued,
    ready: teamComplete && coiClear && scheduled && caseOfficerApproved && credentialsIssued,
  };
};

export default mongoose.model('InspectionAssignment', inspectionAssignmentSchema);
