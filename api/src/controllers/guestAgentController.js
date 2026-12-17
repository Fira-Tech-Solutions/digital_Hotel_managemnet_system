const { z } = require('zod');
const catchAsync = require('../utils/catchAsync');
const { handleGuestAgentChat } = require('../services/guestAgent.service');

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
      bookingDraft: z.any().optional().nullable(),
    })
    .optional()
    .default({ source: 'PORTFOLIO' }),
});

// POST /api/public/agent/chat
exports.chatWithConcierge = catchAsync(async (req, res) => {
  const payload = chatRequestSchema.parse(req.body);

  const result = await handleGuestAgentChat({
    sessionId: payload.sessionId || null,
    message: payload.message,
    language: payload.language,
    context: payload.context,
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
