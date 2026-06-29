import mongoose from 'mongoose';

const stageSchema = new mongoose.Schema(
  {
    label: String,
    desc: String,
    order: Number,
  },
  { _id: false }
);

const workflowSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    n: Number,
    name: { type: String, required: true },
    short: String,
    icon: String,
    accent: String,
    purpose: String,
    summary: String,
    checks: [{ type: String }],
    clause: String,
    fee: String,
    sla: String,
    chairs: String,
    stages: [stageSchema],
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true }
);

export default mongoose.model('Workflow', workflowSchema);
