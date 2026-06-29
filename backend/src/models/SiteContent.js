import mongoose from 'mongoose';

// Generic CMS-style key/value store for editable master content that
// doesn't warrant its own collection: taglines, trust bar, personas,
// AI agents, eligibility rules, land requirements, chair plan, phases.
const siteContentSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    label: String,
    value: mongoose.Schema.Types.Mixed, // array or object payload
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, minimize: false }
);

export default mongoose.model('SiteContent', siteContentSchema);
