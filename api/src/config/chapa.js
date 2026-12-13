const { z } = require('zod');
const ApiError = require('../utils/ApiError');

const chapaEnvSchema = z.object({
  CHAPA_PUBLIC_KEY: z.string().min(1, 'CHAPA_PUBLIC_KEY is required'),
  CHAPA_SECRET_KEY: z.string().min(1, 'CHAPA_SECRET_KEY is required'),
  CHAPA_ENCRYPTION_KEY: z.string().optional().default(''),
  CHAPA_WEBHOOK_SECRET: z.string().optional().default(''),
  APP_BASE_URL: z.string().url('APP_BASE_URL must be a valid URL').default('http://localhost:4000'),
  FRONTEND_URL: z.string().url('FRONTEND_URL must be a valid URL').default('http://localhost:3001'),
});

/**
 * Load and validate Chapa configuration from environment variables.
 * Throws an ApiError(500) when keys are missing during payment operations.
 */
function getChapaConfig() {
  const parsed = chapaEnvSchema.safeParse({
    CHAPA_PUBLIC_KEY: process.env.CHAPA_PUBLIC_KEY,
    CHAPA_SECRET_KEY: process.env.CHAPA_SECRET_KEY,
    CHAPA_ENCRYPTION_KEY: process.env.CHAPA_ENCRYPTION_KEY,
    CHAPA_WEBHOOK_SECRET: process.env.CHAPA_WEBHOOK_SECRET,
    APP_BASE_URL: process.env.APP_BASE_URL || process.env.PUBLIC_BASE_URL || 'http://localhost:4000',
    FRONTEND_URL: process.env.FRONTEND_URL || process.env.MENU_APP_BASE_URL || 'http://localhost:3001',
  });

  if (!parsed.success) {
    const details = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new ApiError(500, `Chapa payment gateway is not properly configured (${details})`);
  }

  return {
    publicKey: parsed.data.CHAPA_PUBLIC_KEY,
    secretKey: parsed.data.CHAPA_SECRET_KEY,
    encryptionKey: parsed.data.CHAPA_ENCRYPTION_KEY,
    webhookSecret: parsed.data.CHAPA_WEBHOOK_SECRET,
    appBaseUrl: parsed.data.APP_BASE_URL.replace(/\/+$/, ''),
    frontendUrl: parsed.data.FRONTEND_URL.replace(/\/+$/, ''),
    apiBaseUrl: 'https://api.chapa.co/v1',
  };
}

/**
 * Validate Chapa config at server startup (warns instead of crashing non-payment routes).
 */
function validateChapaConfigOnBoot() {
  try {
    getChapaConfig();
  } catch (err) {
    // eslint-disable-next-line no-console
    console.warn(`[ChapaConfig] Warning: ${err.message}`);
  }
}

module.exports = { getChapaConfig, validateChapaConfigOnBoot };
