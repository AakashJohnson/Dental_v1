import mongoose from 'mongoose';

const checklistResultSchema = new mongoose.Schema(
  {
    requirementKey: String,
    requiredMin: Number,
    detectedCount: Number,
    satisfied: Boolean,
    critical: Boolean,
    remarks: String,
  },
  { _id: false }
);

const inspectionSessionSchema = new mongoose.Schema(
  {
    inspectionNo: { type: String, unique: true, index: true },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', index: true },
    collegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', index: true },
    workflowKey: { type: String, index: true },
    purpose: String,
    mode: { type: String, enum: ['Live', 'Demo', 'UploadedVideo', 'SelfWalkthrough'], default: 'Live' },
    status: {
      type: String,
      enum: [
        'Scheduled', 'Started', 'Paused', 'Completed', 'Submitted', 'Reviewed', 'Accepted', 'Rejected',
        // remote AI-inspection lifecycle
        'AwaitingWalkthrough', 'WalkthroughDone', 'AIAnalysed', 'ObserverReview',
      ],
      default: 'Scheduled',
      index: true,
    },
    scheduledAt: Date,
    startedAt: Date,
    endedAt: Date,
    // Allocated inspection time-window given to the college for the self-walkthrough.
    window: { start: Date, end: Date },
    allocatedObserverId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    conductedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    assessorId: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    observerIds: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    cameraDeviceInfo: String,
    location: { lat: Number, lng: Number, address: String },
    score: Number,
    verdict: { type: String, enum: ['Recommended', 'Conditional', 'Deficient', null], default: null },
    weightedGot: Number,
    weightedTotal: Number,
    summaryCounts: { type: mongoose.Schema.Types.Mixed, default: {} },
    checklistResult: [checklistResultSchema],
    reportPdfUrl: String,
    reportHash: String,
    submittedAt: Date,
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    reviewedAt: Date,
    reviewRemarks: String,

    // ── Recorded self-walkthrough video ──
    video: {
      storageKey: String,
      fileUrl: String,
      mimeType: String,
      sizeBytes: Number,
      durationSec: Number,
      uploadedAt: Date,
      // Chain-of-custody captured by the recording device at shoot time —
      // surfaced at the top of the AI Inspection Report for evidentiary integrity.
      recording: {
        recordedBy: { name: String, designation: String },
        recordedAt: Date, // capture clock (device), distinct from uploadedAt
        frameCount: Number,
        engine: String,
        device: {
          make: String,
          model: String,
          os: String,
          app: String,
          carrier: String,
          ip: String,
        },
        location: {
          lat: Number,
          lng: Number,
          accuracyM: Number,
          place: String,
          district: String,
          state: String,
          source: String, // e.g. 'Device GPS + GLONASS'
          mockLocation: Boolean,
        },
      },
    },

    // ── AI analysis of the walkthrough (detection aggregation + LLM) ──
    aiAnalysis: {
      counts: { type: mongoose.Schema.Types.Mixed, default: {} }, // requirementKey -> detected count
      anomalies: { type: mongoose.Schema.Types.Mixed, default: [] }, // [{ requirementKey, claimed, detected, severity, note }]
      frameCount: Number,
      engine: String, // 'browser-cocossd' | 'server-yolo'
      // C4 — mocked DantaDrishti detection points (mock:true) + human-review exceptions.
      mockDetection: { type: mongoose.Schema.Types.Mixed, default: null },
      generatedAt: Date,
    },
    aiReport: {
      recommendation: String, // Recommended | Conditional | Deficient
      narrative: String,
      summary: String,
      defects: { type: mongoose.Schema.Types.Mixed, default: [] }, // [{ clause, text, severity }]
      model: String, // ollama model used, or 'template-fallback'
      generatedAt: Date,
    },

    // ── Equipment-section (VIII–IX, Annexure II) compliance the report is built on ──
    // Department-wise declared-vs-required-vs-AI-detected breakdown — the observer
    // reviews and signs off against this exact structure.
    equipmentReview: {
      intake: Number,
      score: Number,
      verdict: String,
      criticalMissing: Boolean,
      weightMet: Number,
      weightTotal: Number,
      departments: { type: mongoose.Schema.Types.Mixed, default: [] }, // [{ key, title, clause, items: [{ key, label, required, available, detected, met, critical, clause }] }]
      deficiencies: { type: mongoose.Schema.Types.Mixed, default: [] },
      generatedAt: Date,
    },

    // ── Physical joint-assessment co-sign (C5 · D1 · FR-REV-1 · doc03 2.7) ──
    // ≥2 assessors co-sign the Joint Assessment Report; the 24h/midnight rule is
    // checked against the inspection end time. Inputs are the mocked detection
    // results — only the detection layer is simulated, the sign-off is real.
    jointAssessment: {
      assessorSignoffs: { type: mongoose.Schema.Types.Mixed, default: [] }, // [{ assessorId, name, signedAt, signature }]
      dualSigned: { type: Boolean, default: false },
      signedWithin24h: { type: Boolean, default: null },
      verificationId: String,
      sealedAt: Date,
    },

    // ── Unified compliance-engine output (B3 · doc 06 §5) ──
    compliance: {
      riskScore: Number,
      severityBand: String, // none | minor | major | gross | integrity
      suggestedOutcome: String, // engine-suggested EC outcome (advisory, D2)
      normSetKey: String,
      deficiencies: { type: mongoose.Schema.Types.Mixed, default: [] }, // [{ label, severity, required, available, clause }]
      generatedAt: Date,
    },

    // ── Virtual observer remote review + sign-off ──
    observerReview: {
      decision: { type: String, enum: ['Accepted', 'Conditional', 'Rejected', null], default: null },
      remarks: String,
      annotations: { type: mongoose.Schema.Types.Mixed, default: [] }, // [{ atSec, text, requirementKey }]
      ownVerdict: { type: String, enum: ['Recommended', 'Conditional', 'Deficient', null], default: null }, // observer's independent verdict
      agreesWithAi: { type: Boolean, default: null }, // did the observer concur with the AI assessment?
      // Per-department sign-off against the equipment proforma checklist.
      sectionSignoffs: { type: mongoose.Schema.Types.Mixed, default: [] }, // [{ key, title, verified: bool, remarks }]
      signedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
      signedAt: Date,
    },
  },
  { timestamps: true }
);

export default mongoose.model('InspectionSession', inspectionSessionSchema);
