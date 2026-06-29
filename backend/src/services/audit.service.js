import AuditLog from '../models/AuditLog.js';

// Fire-and-forget audit record. Never throws into the request path.
export async function logAudit(req, { action, entityType, entityId, before, after }) {
  try {
    await AuditLog.create({
      actorId: req?.user?._id,
      actorRole: req?.user?.role,
      action,
      entityType,
      entityId,
      before,
      after,
      ipAddress: req?.ip,
      userAgent: req?.headers?.['user-agent'],
    });
  } catch (err) {
    console.error('[audit] failed to write log:', err.message);
  }
}

export default logAudit;
