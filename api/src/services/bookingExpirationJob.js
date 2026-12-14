const prisma = require('../utils/prisma');
const { emitBookingUpdated, emitRoomsUpdated } = require('../sockets');

/**
 * Transition unpaid PENDING_PAYMENT reservations whose 20-minute hold has expired to EXPIRED,
 * freeing held rooms back into live availability.
 */
async function expireStalePendingBookings() {
  const now = new Date();
  const stale = await prisma.booking.findMany({
    where: {
      status: 'PENDING_PAYMENT',
      expiresAt: { lt: now },
    },
    select: { id: true, hotelId: true, roomTypeId: true, confirmationCode: true },
  });

  if (stale.length === 0) return 0;

  const ids = stale.map((b) => b.id);
  const res = await prisma.booking.updateMany({
    where: {
      id: { in: ids },
      status: 'PENDING_PAYMENT',
    },
    data: {
      status: 'EXPIRED',
    },
  });

  if (res.count > 0) {
    emitRoomsUpdated({ reason: 'hold_expired', count: res.count });
    for (const item of stale) {
      emitBookingUpdated({ id: item.id, status: 'EXPIRED', confirmationCode: item.confirmationCode });
    }
  }

  return res.count;
}

let timerRef = null;

function startBookingExpirationJob(intervalMs = 60000) {
  if (timerRef) return timerRef;
  expireStalePendingBookings().catch(() => {});
  timerRef = setInterval(() => {
    expireStalePendingBookings().catch((err) => {
      // eslint-disable-next-line no-console
      console.error('[BookingExpirationJob] Error:', err.message);
    });
  }, intervalMs);
  if (typeof timerRef.unref === 'function') {
    timerRef.unref();
  }
  return timerRef;
}

module.exports = {
  expireStalePendingBookings,
  startBookingExpirationJob,
};
