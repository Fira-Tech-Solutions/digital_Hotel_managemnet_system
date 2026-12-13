const { z } = require('zod');
const ApiError = require('../utils/ApiError');
const catchAsync = require('../utils/catchAsync');
const chapaService = require('../services/chapa.service');

const initializeSchema = z.object({
  orderId: z.string().uuid(),
  orderType: z.enum(['HOTEL_BOOKING', 'DINING_ORDER', 'EVENT_BOOKING']),
  depositAmount: z.number().positive().optional(),
  customerEmail: z.string().email().optional(),
  customerName: z.string().min(1).max(120).optional(),
});

// POST /api/payments/initialize
exports.initializePayment = catchAsync(async (req, res) => {
  const data = initializeSchema.parse(req.body);
  const result = await chapaService.initializePayment({
    ...data,
    returnOrigin: req.get('origin'),
  });

  res.status(200).json({
    success: true,
    data: result,
  });
});

// GET & POST /api/payments/webhook/chapa
exports.chapaWebhook = catchAsync(async (req, res) => {
  if (req.method === 'POST') {
    const validSig = chapaService.verifyWebhookSignature(req.rawBody, req.headers);
    if (!validSig) {
      throw new ApiError(401, 'Invalid Chapa webhook signature');
    }
  }

  const txRef =
    req.body?.tx_ref ||
    req.body?.trx_ref ||
    req.query?.tx_ref ||
    req.query?.trx_ref;

  if (!txRef) {
    throw new ApiError(400, 'Missing tx_ref in Chapa callback');
  }

  const result = await chapaService.verifyAndFinalizePayment(String(txRef));

  res.status(200).json({
    success: true,
    data: {
      txRef: result.transaction.txRef,
      status: result.status,
      alreadyProcessed: result.alreadyProcessed,
    },
  });
});

// GET /api/payments/status/:txRef
exports.getPaymentStatus = catchAsync(async (req, res) => {
  const { txRef } = req.params;
  const result = await chapaService.verifyAndFinalizePayment(txRef);
  const { transaction, order, status } = result;

  res.json({
    success: true,
    data: {
      txRef: transaction.txRef,
      orderId: transaction.orderId,
      orderType: transaction.orderType,
      status,
      amount: Number(transaction.amount),
      currency: transaction.currency,
      chapaReference: transaction.chapaReference,
      paymentMethod: transaction.paymentMethod,
      verifiedAt: transaction.verifiedAt,
      createdAt: transaction.createdAt,
      order: order
        ? {
            ...order,
            totalAmount: order.total,
          }
        : null,
    },
  });
});
