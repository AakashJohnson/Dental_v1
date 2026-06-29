import mongoose from 'mongoose';

// Minimal demo-scope schema for the DantaDrishti video-analysis pipeline.
const videoAnalysisSchema = new mongoose.Schema(
  {
    status: {
      type: String,
      enum: ['queued', 'processing', 'done', 'failed'],
      default: 'queued',
      index: true,
    },
    originalVideoUrl: String,
    annotatedVideoUrl: String,
    reportPdfUrl: String, // populated in Phase 3 (PDF)

    summaryCounts: { type: mongoose.Schema.Types.Mixed, default: {} },
    complianceScore: Number,

    completedAt: Date,
  },
  { timestamps: true } // adds createdAt / updatedAt
);

export default mongoose.model('VideoAnalysis', videoAnalysisSchema);