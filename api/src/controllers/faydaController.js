const { z } = require('zod');
const catchAsync = require('../utils/catchAsync');
const { getFaydaStatus } = require('../config/fayda');
const verifaydaService = require('../services/verifayda.service');

const authorizeSchema = z.object({
  targetType: z.enum(['CHECKOUT', 'PRE_CHECKIN', 'FRONT_DESK', 'EMPLOYEE']).default('CHECKOUT'),
  returnUrl: z.string().optional(),
  bookingId: z.string().uuid().optional().nullable(),
  employeeId: z.string().uuid().optional().nullable(),
});

// GET /api/auth/fayda/status
exports.getStatus = catchAsync(async (_req, res) => {
  res.json({
    success: true,
    data: getFaydaStatus(),
  });
});

// POST /api/auth/fayda/authorize (or GET for direct browser launch)
exports.authorize = catchAsync(async (req, res) => {
  const raw = req.method === 'GET' ? req.query : req.body;
  const parsed = authorizeSchema.parse(raw || {});
  const result = await verifaydaService.createAuthorizationRequest({
    targetType: parsed.targetType,
    returnUrl: parsed.returnUrl || req.headers.referer,
    bookingId: parsed.bookingId || null,
    employeeId: parsed.employeeId || null,
  });

  if (req.method === 'GET' && req.query.redirect === 'true') {
    if (result.live && result.authorizationUrl) {
      return res.redirect(302, result.authorizationUrl);
    }
    const target = parsed.returnUrl || req.headers.referer || '/';
    const sep = target.includes('?') ? '&' : '?';
    return res.redirect(302, `${target}${sep}fayda_status=coming_soon`);
  }

  return res.json({
    success: true,
    data: result,
  });
});

// GET /api/auth/fayda/callback
exports.callback = catchAsync(async (req, res) => {
  const { code, state, error, error_description: errorDescription } = req.query;
  const result = await verifaydaService.completeFaydaCallback({
    code,
    state,
    oauthError: error,
    oauthErrorDescription: errorDescription,
    req,
  });

  return res.redirect(302, result.redirectUrl);
});

// GET /api/auth/fayda/session/:sessionId
exports.getSession = catchAsync(async (req, res) => {
  const data = await verifaydaService.getVerifiedSessionPayload(req.params.sessionId);
  return res.json({
    success: true,
    data,
  });
});
