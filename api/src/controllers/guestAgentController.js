const { z } = require('zod');
const catchAsync = require('../utils/catchAsync');
const { handleGuestAgentChat } = require('../services/guestAgent.service');
const { streamGuestAgentChat } = require('../services/guestAgentStream.service');

const chatRequestSchema = z.object({
  sessionId: z.string().uuid().optional().nullable(),
  message: z.string().trim().min(1, 'Please enter a message').max(2000),
  language: z.enum(['en', 'am', 'auto']).optional().default('auto'),
  context: z
    .object({
      source: z.enum(['PORTFOLIO', 'MENU']).optional().default('PORTFOLIO'),
      page: z.string().max(255).optional().nullable(),
      tableQrToken: z.string().max(255).optional().nullable(),
      currentCart: z.array(z.any()).max(100).optional().default([]),
      cartState: z.array(z.any()).max(100).optional(),
      bookingDraft: z.any().optional().nullable(),
    })
    .optional()
    .default({ source: 'PORTFOLIO' }),
});

// POST /api/public/agent/chat
exports.chatWithConcierge = catchAsync(async (req, res) => {
  const payload = chatRequestSchema.parse(req.body);
  const ctx = {
    ...payload.context,
    currentCart: payload.context?.cartState ?? payload.context?.currentCart ?? [],
  };

  const result = await handleGuestAgentChat({
    sessionId: payload.sessionId || null,
    message: payload.message,
    language: payload.language,
    context: ctx,
    reqMeta: {
      origin: req.headers.origin || null,
      ip: req.ip || null,
      userAgent: req.get('user-agent') || 'GuestConciergeWeb',
    },
  });

  res.json({
    success: true,
    data: result,
  });
});

// POST /api/public/agent/stream -> Server-Sent Events (SSE) token & action streaming
exports.streamWithConcierge = async (req, res, next) => {
  let payload;
  try {
    payload = chatRequestSchema.parse(req.body);
  } catch (err) {
    return next(err);
  }

  let closed = false;
  res.on('close', () => {
    if (!res.writableFinished) {
      closed = true;
    }
  });

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');
  if (typeof res.flushHeaders === 'function') {
    res.flushHeaders();
  }

  const sendSse = (eventName, dataObj) => {
    if (closed || res.writableEnded) return;
    res.write(`event: ${eventName}\n`);
    res.write(`data: ${JSON.stringify(dataObj)}\n\n`);
  };

  try {
    await streamGuestAgentChat({
      sessionId: payload.sessionId || null,
      message: payload.message,
      language: payload.language,
      context: {
        ...payload.context,
        cartState: payload.context?.cartState ?? payload.context?.currentCart ?? [],
      },
      reqMeta: {
        origin: req.headers.origin || null,
        ip: req.ip || null,
        userAgent: req.get('user-agent') || 'GuestConciergeStream',
      },
      sendSse,
    });
  } catch (err) {
    sendSse('error', { message: err.message || 'Streaming error' });
  } finally {
    if (!res.writableEnded) {
      res.end();
    }
  }
};
