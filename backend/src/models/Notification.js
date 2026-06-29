import mongoose from 'mongoose';

// Role-scoped, per-user notifications emitted on every workflow transition and
// stage action. Never carries restricted college detail — only the application
// reference + a role-appropriate message (see notification.service.js).
const notificationSchema = new mongoose.Schema(
  {
    userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true },
    role: { type: String, index: true },
    applicationId: { type: mongoose.Schema.Types.ObjectId, ref: 'Application', index: true },
    applicationNo: String,
    type: { type: String, index: true }, // e.g. 'status_changed', 'deficiency_issued'
    message: String,
    fromStatus: String,
    toStatus: String,
    read: { type: Boolean, default: false, index: true },
  },
  { timestamps: true }
);

notificationSchema.index({ userId: 1, read: 1, createdAt: -1 });

export default mongoose.model('Notification', notificationSchema);
