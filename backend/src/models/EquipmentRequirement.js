import mongoose from 'mongoose';

const equipmentRequirementSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true, index: true },
    label: { type: String, required: true },
    clause: String,
    min: { type: Number, default: 1 },
    note: String,
    cocoClasses: [{ type: String }],
    icon: String,
    critical: { type: Boolean, default: false },
    workflows: [{ type: String }],
    isActive: { type: Boolean, default: true },
    order: { type: Number, default: 0 },
  },
  { timestamps: true }
);

export default mongoose.model('EquipmentRequirement', equipmentRequirementSchema);
