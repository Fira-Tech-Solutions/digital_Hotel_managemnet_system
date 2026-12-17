const crypto = require('crypto');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const { getChapaConfig } = require('../config/chapa');
const { roundCurrency } = require('../utils/pricing');
const { emitNewOrder, emitOrderUpdate, emitBookingUpdated } = require('../sockets');
const { logAudit } = require('../utils/audit');
const {
  resolvePortfolioBaseUrl,
  dispatchPostPaymentDelivery,
} = require('./bookingNotificationService');

const ORDER_TYPE_PREFIX = {
  HOTEL_BOOKING: 'HTL',
  DINING_ORDER: 'DIN',
  EVENT_BOOKING: 'EVT',
};

const orderInclude = {
  table: true,
  items: {
    include: {
      customizations: true,
    },
  },
};

function generateTxRef(orderType) {
  const prefix = ORDER_TYPE_PREFIX[orderType] || 'PAY';
  return `${prefix}-${Date.now()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function sanitizeCustomizationText(text, maxLen) {
  const cleaned = String(text || '')
    .replace(/[^a-zA-Z0-9 ._-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
  return maxLen ? cleaned.slice(0, maxLen) : cleaned;
}

function resolveFrontendBase(config, returnOrigin) {
  if (!returnOrigin) return config.frontendUrl;
  try {
    const parsed = new URL(returnOrigin);
    if (!['http:', 'https:'].includes(parsed.protocol)) return config.frontendUrl;
    const allowed = (process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
    if (allowed.includes(parsed.origin) || process.env.NODE_ENV !== 'production') {
      return parsed.origin;
    }
  } catch {
    // fallback to configured FRONTEND_URL
  }
  return config.frontendUrl;
}

async function computeRemainingDiningBalance(order) {
  const paidAgg = await prisma.paymentTransaction.aggregate({
    where: {
      orderId: order.id,
      orderType: 'DINING_ORDER',
      status: 'PAID',
    },
    _sum: { amount: true },
  });
  const paidAmount = Number(paidAgg._sum.amount || 0);
  return roundCurrency(Math.max(0, Number(order.total) - paidAmount));
}

async function computeRemainingBookingBalance(booking) {
  const paidAgg = await prisma.paymentTransaction.aggregate({
    where: {
      orderId: booking.id,
      orderType: 'HOTEL_BOOKING',
      status: 'PAID',
    },
    _sum: { amount: true },
  });
  const paidAmount = Number(paidAgg._sum.amount || 0);
  const due = Number(booking.netPayableAmount || booking.totalPayable || booking.totalPrice || 0);
  return roundCurrency(Math.max(0, due - paidAmount));
}

/**
 * Initialize a Chapa Hosted Checkout session for a server-verified DINING_ORDER or HOTEL_BOOKING.
 */
async function initializePayment({
  orderId,
  orderType,
  depositAmount,
  customerEmail,
  customerName,
  returnOrigin,
}) {
  const config = getChapaConfig();

  if (orderType !== 'DINING_ORDER' && orderType !== 'HOTEL_BOOKING') {
    throw new ApiError(
      400,
      `Payment type ${orderType} is not enabled yet. Supported types: DINING_ORDER, HOTEL_BOOKING.`
    );
  }

  let amount = 0;
  let currency = 'ETB';
  let hotelName = 'Dembel View International Hotel';
  let description = 'Dembel View International Hotel Payment';
  let defaultName = 'Hotel Guest';
  let defaultEmail = 'dembelviewinthotel@gmail.com';
  let returnPath = '/payment/callback';

  if (orderType === 'DINING_ORDER') {
    const order = await prisma.order.findUnique({
      where: { id: orderId },
      include: {
        table: true,
        hotel: true,
        items: true,
      },
    });

    if (!order) {
      throw new ApiError(404, 'Dining order not found');
    }

    if (order.paymentStatus === 'COMPLETED') {
      throw new ApiError(400, 'This dining order has already been paid');
    }

    const remainingBalance = await computeRemainingDiningBalance(order);
    if (remainingBalance <= 0) {
      throw new ApiError(400, 'No remaining balance due on this dining order');
    }

    amount = remainingBalance;
    currency = 'ETB';
    hotelName = sanitizeCustomizationText(order.hotel?.name || 'Dembel View International Hotel', 16) || 'Dembel Dining';
    const tableLabel = order.table?.number ? `Table ${order.table.number}` : 'Dining';
    description = sanitizeCustomizationText(
      `${tableLabel} dining order ${order.items.length} items ETB`,
      50
    );
    defaultName = `${tableLabel} Guest`;
  } else {
    const booking = await prisma.booking.findUnique({
      where: { id: orderId },
      include: {
        guest: true,
        roomType: true,
        hotel: true,
      },
    });

    if (!booking) {
      throw new ApiError(404, 'Hotel booking not found');
    }

    if (booking.paymentStatus === 'COMPLETED') {
      throw new ApiError(400, 'This booking has already been paid in full');
    }

    const remainingBalance = await computeRemainingBookingBalance(booking);
    if (remainingBalance <= 0) {
      throw new ApiError(400, 'No remaining balance due on this booking');
    }

    amount = remainingBalance;
    currency = booking.currency || 'ETB';
    hotelName = sanitizeCustomizationText(booking.hotel?.name || 'Dembel View International Hotel', 16) || 'Dembel Stay';
    description = sanitizeCustomizationText(
      `Booking ${booking.confirmationCode} ${booking.roomType?.name || 'Stay'}`,
      50
    );
    defaultName =
      booking.guest?.fullName ||
      `${booking.guest?.firstName || 'Hotel'} ${booking.guest?.lastName || 'Guest'}`.trim();
    defaultEmail = booking.guest?.email || defaultEmail;
    if (booking.confirmationCode && booking.accessToken) {
      returnPath = `/booking/confirmation?ref=${encodeURIComponent(booking.confirmationCode)}&token=${encodeURIComponent(booking.accessToken)}`;
    } else {
      returnPath = '/booking';
    }
  }

  const txRef = generateTxRef(orderType);

  const frontendBase =
    orderType === 'HOTEL_BOOKING' && !returnOrigin
      ? resolvePortfolioBaseUrl()
      : resolveFrontendBase(config, returnOrigin);
  const callbackUrl = `${config.appBaseUrl}/api/payments/webhook/chapa`;
  const sep = returnPath.includes('?') ? '&' : '?';
  const returnUrl = `${frontendBase}${returnPath}${sep}tx_ref=${encodeURIComponent(txRef)}`;

  const nameParts = String(customerName || defaultName).trim().split(/\s+/);
  const firstName = nameParts[0] || 'Guest';
  const lastName = nameParts.slice(1).join(' ') || 'Guest';
  const email = customerEmail || defaultEmail;

  // Persist PENDING PaymentTransaction before calling Chapa
  const tx = await prisma.paymentTransaction.create({
    data: {
      txRef,
      orderId,
      orderType,
      amount,
      currency,
      status: 'PENDING',
    },
  });

  const payload = {
    amount: amount.toFixed(2),
    currency,
    email,
    first_name: firstName,
    last_name: lastName,
    tx_ref: txRef,
    callback_url: callbackUrl,
    return_url: returnUrl,
    customization: {
      title: hotelName,
      description,
    },
  };

  let chapaJson;
  let resOk = false;
  try {
    const response = await fetch(`${config.apiBaseUrl}/transaction/initialize`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${config.secretKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });
    resOk = response.ok;
    chapaJson = await response.json();
  } catch (err) {
    await prisma.paymentTransaction.update({
      where: { id: tx.id },
      data: {
        status: 'FAILED',
        rawResponse: { error: err.message },
      },
    });
    throw new ApiError(502, `Unable to reach Chapa payment gateway: ${err.message}`);
  }

  if (!resOk || chapaJson?.status !== 'success' || !chapaJson?.data?.checkout_url) {
    await prisma.paymentTransaction.update({
      where: { id: tx.id },
      data: {
        status: 'FAILED',
        rawResponse: chapaJson || {},
      },
    });
    const msg =
      typeof chapaJson?.message === 'string'
        ? chapaJson.message
        : JSON.stringify(chapaJson?.message || 'Chapa initialization failed');
    throw new ApiError(502, `Chapa initialization failed: ${msg}`);
  }

  const checkoutUrl = chapaJson.data.checkout_url;
  await prisma.paymentTransaction.update({
    where: { id: tx.id },
    data: {
      checkoutUrl,
      rawResponse: chapaJson,
    },
  });

  return {
    checkoutUrl,
    txRef,
    amount,
    currency,
  };
}

/**
 * Call Chapa API v1 /v1/transaction/verify/:txRef directly.
 */
async function verifyTransaction(txRef) {
  const config = getChapaConfig();
  const response = await fetch(
    `${config.apiBaseUrl}/transaction/verify/${encodeURIComponent(txRef)}`,
    {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${config.secretKey}`,
      },
    }
  );
  let payload = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }
  return {
    ok: response.ok,
    statusCode: response.status,
    payload,
  };
}

function safeCompareHex(a, b) {
  if (!a || !b) return false;
  const bufA = Buffer.from(String(a).trim(), 'utf8');
  const bufB = Buffer.from(String(b).trim(), 'utf8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

/**
 * Verify Chapa webhook HMAC signature when CHAPA_WEBHOOK_SECRET is configured.
 */
function verifyWebhookSignature(rawBody, headers = {}) {
  const config = getChapaConfig();
  if (!config.webhookSecret) {
    return true;
  }

  const chapaSig = headers['chapa-signature'] || headers['Chapa-Signature'];
  const xChapaSig = headers['x-chapa-signature'] || headers['X-Chapa-Signature'];

  if (!chapaSig && !xChapaSig) {
    return false;
  }

  const bodyText = rawBody ? rawBody.toString('utf8') : '';
  const expectedBodyHmac = crypto
    .createHmac('sha256', config.webhookSecret)
    .update(bodyText)
    .digest('hex');
  const expectedSecretHmac = crypto
    .createHmac('sha256', config.webhookSecret)
    .update(config.webhookSecret)
    .digest('hex');

  if (chapaSig && (safeCompareHex(chapaSig, expectedBodyHmac) || safeCompareHex(chapaSig, expectedSecretHmac))) {
    return true;
  }
  if (xChapaSig && (safeCompareHex(xChapaSig, expectedBodyHmac) || safeCompareHex(xChapaSig, expectedSecretHmac))) {
    return true;
  }
  return false;
}

/**
 * Idempotently verify a transaction with Chapa and finalize the order + invoice + kitchen dispatch.
 */
async function verifyAndFinalizePayment(txRef) {
  const tx = await prisma.paymentTransaction.findUnique({
    where: { txRef },
  });

  if (!tx) {
    throw new ApiError(404, `Payment transaction ${txRef} not found`);
  }

  const loadOrder = () => {
    if (tx.orderType === 'DINING_ORDER') {
      return prisma.order.findUnique({ where: { id: tx.orderId }, include: orderInclude });
    }
    if (tx.orderType === 'HOTEL_BOOKING') {
      return prisma.booking.findUnique({
        where: { id: tx.orderId },
        include: {
          guest: { select: { id: true, firstName: true, lastName: true, fullName: true, email: true, phone: true } },
          roomType: { select: { id: true, name: true } },
          room: { select: { id: true, number: true } },
          bookingRooms: {
            include: { room: { select: { id: true, number: true, floor: true } } },
            orderBy: { room: { number: 'asc' } },
          },
        },
      });
    }
    return Promise.resolve(null);
  };

  // Strict idempotency: already PAID
  if (tx.status === 'PAID') {
    const order = await loadOrder();
    return {
      status: 'PAID',
      alreadyProcessed: true,
      transaction: tx,
      order,
    };
  }

  let verification;
  try {
    verification = await verifyTransaction(txRef);
  } catch (err) {
    // Transient network failure while polling -> keep PENDING
    const order = await loadOrder();
    return {
      status: tx.status,
      alreadyProcessed: false,
      transaction: tx,
      order,
      verificationError: err.message,
    };
  }

  const payload = verification.payload;
  const chapaStatus = String(payload?.data?.status || '').toLowerCase();

  // Not yet paid / checkout still open
  if (!verification.ok || !payload?.data || chapaStatus === 'pending' || chapaStatus === '') {
    const order = await loadOrder();
    return {
      status: tx.status,
      alreadyProcessed: false,
      transaction: tx,
      order,
    };
  }

  if (chapaStatus === 'failed' || chapaStatus === 'cancelled') {
    const updatedTx = await prisma.paymentTransaction.update({
      where: { id: tx.id },
      data: {
        status: 'FAILED',
        chapaReference: payload.data.reference || tx.chapaReference,
        paymentMethod: payload.data.method || tx.paymentMethod,
        rawResponse: payload,
      },
    });
    if (tx.orderType === 'DINING_ORDER') {
      await prisma.order.updateMany({
        where: { id: tx.orderId, paymentStatus: 'PENDING' },
        data: { paymentStatus: 'FAILED' },
      });
    } else if (tx.orderType === 'HOTEL_BOOKING') {
      await prisma.booking.updateMany({
        where: { id: tx.orderId, paymentStatus: 'PENDING' },
        data: { paymentStatus: 'FAILED' },
      });
    }
    const order = await loadOrder();
    return {
      status: 'FAILED',
      alreadyProcessed: false,
      transaction: updatedTx,
      order,
    };
  }

  if (chapaStatus === 'success') {
    const verifiedAmount = Number(payload.data.amount || 0);
    const verifiedCurrency = String(payload.data.currency || '').toUpperCase();

    const expectedCurrency = String(tx.currency || 'ETB').toUpperCase();
    if (verifiedAmount + 0.001 < Number(tx.amount) || verifiedCurrency !== expectedCurrency) {
      await prisma.paymentTransaction.update({
        where: { id: tx.id },
        data: {
          status: 'FAILED',
          rawResponse: payload,
        },
      });
      throw new ApiError(
        400,
        `Verified Chapa amount or currency does not match expected ${expectedCurrency} balance`
      );
    }

    const result = await prisma.$transaction(async (db) => {
      const claim = await db.paymentTransaction.updateMany({
        where: { id: tx.id, status: { not: 'PAID' } },
        data: {
          status: 'PAID',
          chapaReference: payload.data.reference || null,
          paymentMethod: payload.data.method || payload.data.payment_method || 'chapa',
          rawResponse: payload,
          verifiedAt: new Date(),
        },
      });

      const updatedTx = await db.paymentTransaction.findUnique({ where: { id: tx.id } });
      let updatedOrder = null;

      if (tx.orderType === 'DINING_ORDER') {
        if (claim.count === 1) {
          updatedOrder = await db.order.update({
            where: { id: tx.orderId },
            data: {
              paymentStatus: 'COMPLETED',
              paidAt: new Date(),
            },
            include: orderInclude,
          });

          const invoice = await db.invoice.upsert({
            where: { orderId: updatedOrder.id },
            update: {
              subtotal: updatedOrder.subtotal,
              tax: updatedOrder.vatAmount,
              total: updatedOrder.total,
              status: 'paid',
            },
            create: {
              hotelId: updatedOrder.hotelId,
              orderId: updatedOrder.id,
              subtotal: updatedOrder.subtotal,
              tax: updatedOrder.vatAmount,
              total: updatedOrder.total,
              status: 'paid',
            },
          });

          await db.payment.create({
            data: {
              hotelId: updatedOrder.hotelId,
              invoiceId: invoice.id,
              amount: updatedTx.amount,
              method: 'MOBILE_PAYMENT',
              status: 'COMPLETED',
              reference: updatedTx.txRef,
              notes: `Chapa verified (${updatedTx.chapaReference || updatedTx.txRef})`,
            },
          });
        } else {
          updatedOrder = await db.order.findUnique({
            where: { id: tx.orderId },
            include: orderInclude,
          });
        }
      } else if (tx.orderType === 'HOTEL_BOOKING') {
        const bookingInclude = {
          guest: {
            select: { id: true, firstName: true, lastName: true, fullName: true, email: true, phone: true },
          },
          roomType: { select: { id: true, name: true } },
          room: { select: { id: true, number: true } },
          bookingRooms: {
            include: { room: { select: { id: true, number: true, floor: true } } },
            orderBy: { room: { number: 'asc' } },
          },
        };
        if (claim.count === 1) {
          const existingBooking = await db.booking.findUnique({ where: { id: tx.orderId } });
          const generatedFsNumber =
            existingBooking?.fsNumber || `FS-${Date.now().toString().slice(-8)}`;
          const paidAtNow = new Date();
          const shouldConfirm = ['PENDING', 'PENDING_PAYMENT', 'EXPIRED'].includes(
            existingBooking?.status
          );
          updatedOrder = await db.booking.update({
            where: { id: tx.orderId },
            data: {
              paymentStatus: 'COMPLETED',
              paymentGatewayRef: updatedTx.chapaReference || updatedTx.txRef,
              fsNumber: generatedFsNumber,
              paidAt: paidAtNow,
              confirmedAt: shouldConfirm ? existingBooking?.confirmedAt || paidAtNow : existingBooking?.confirmedAt,
              expiresAt: null,
              status: shouldConfirm ? 'CONFIRMED' : existingBooking?.status,
            },
            include: bookingInclude,
          });

          if (updatedOrder.guestId) {
            await db.guest.update({
              where: { id: updatedOrder.guestId },
              data: { totalStays: { increment: 1 } },
            });
          }

          await db.payment.create({
            data: {
              hotelId: updatedOrder.hotelId,
              guestId: updatedOrder.guestId,
              bookingId: updatedOrder.id,
              amount: updatedTx.amount,
              method: 'MOBILE_PAYMENT',
              status: 'COMPLETED',
              reference: updatedTx.txRef,
              notes: `Chapa booking verified (${updatedTx.chapaReference || updatedTx.txRef}) • ${updatedTx.currency}`,
            },
          });
        } else {
          updatedOrder = await db.booking.findUnique({
            where: { id: tx.orderId },
            include: bookingInclude,
          });
        }
      }

      return {
        transitioned: claim.count === 1,
        transaction: updatedTx,
        order: updatedOrder,
      };
    });

    // Dispatch downstream hooks ONLY on first verified PAID transition
    if (result.transitioned && result.order) {
      if (tx.orderType === 'DINING_ORDER') {
        emitNewOrder(result.order);
        emitOrderUpdate(result.order);
        logAudit({
          hotelId: result.order.hotelId,
          staffId: null,
          action: 'payment.chapa_verified',
          resource: 'Order',
          resourceId: result.order.id,
          details: {
            txRef: result.transaction.txRef,
            chapaReference: result.transaction.chapaReference,
            amount: Number(result.transaction.amount),
            currency: result.transaction.currency,
          },
        });
      } else if (tx.orderType === 'HOTEL_BOOKING') {
        emitBookingUpdated(result.order);
        dispatchPostPaymentDelivery(result.order.id).catch((err) => {
          // eslint-disable-next-line no-console
          console.error('[Chapa] Post-payment ticket/receipt delivery error:', err?.message || err);
        });
        logAudit({
          hotelId: result.order.hotelId,
          staffId: null,
          action: 'payment.booking_chapa_verified',
          resource: 'Booking',
          resourceId: result.order.id,
          details: {
            txRef: result.transaction.txRef,
            chapaReference: result.transaction.chapaReference,
            fsNumber: result.order.fsNumber,
            amount: Number(result.transaction.amount),
            currency: result.transaction.currency,
          },
        });
      }
    }

    return {
      status: 'PAID',
      alreadyProcessed: !result.transitioned,
      transaction: result.transaction,
      order: result.order,
    };
  }

  const order = await loadOrder();
  return {
    status: tx.status,
    alreadyProcessed: false,
    transaction: tx,
    order,
  };
}

module.exports = {
  initializePayment,
  verifyTransaction,
  verifyWebhookSignature,
  verifyAndFinalizePayment,
};
