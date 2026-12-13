const prisma = require('./prisma');

function extractClientIp(req) {
  if (!req) return null;
  const forwarded = req.headers?.['x-forwarded-for'];
  if (forwarded) {
    return String(forwarded).split(',')[0].trim();
  }
  return req.ip || req.socket?.remoteAddress || null;
}

/**
 * Write an immutable audit trail entry for bookings, rate overrides, check-ins, and cancellations.
 * @param {Object} params
 * @param {string} params.hotelId
 * @param {string} [params.staffId]
 * @param {string} params.action
 * @param {string} params.resource
 * @param {string} [params.resourceId]
 * @param {Object} [params.oldValues]
 * @param {Object} [params.newValues]
 * @param {Object} [params.details] - Backward-compatible alias for newValues
 * @param {Object} [params.req] - Express request for extracting ipAddress & userAgent
 * @param {string} [params.ipAddress]
 * @param {string} [params.userAgent]
 */
async function logAudit({
  hotelId,
  staffId,
  action,
  resource,
  resourceId,
  oldValues,
  newValues,
  details,
  req,
  ipAddress,
  userAgent,
}) {
  try {
    const resolvedNew = newValues !== undefined ? newValues : details;
    await prisma.auditLog.create({
      data: {
        hotelId,
        staffId: staffId || null,
        action,
        resource,
        resourceId: resourceId || null,
        oldValues: oldValues !== undefined && oldValues !== null ? JSON.stringify(oldValues) : null,
        newValues: resolvedNew !== undefined && resolvedNew !== null ? JSON.stringify(resolvedNew) : null,
        ipAddress: ipAddress || extractClientIp(req),
        userAgent: userAgent || req?.get?.('user-agent') || req?.headers?.['user-agent'] || null,
      },
    });
  } catch (err) {
    // Audit logging should never crash the primary transaction
    console.error('[AuditLog] Failed to write audit entry:', err.message);
  }
}

module.exports = { logAudit, extractClientIp };
