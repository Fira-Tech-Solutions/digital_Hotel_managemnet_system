const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const prisma = require('../utils/prisma');
const ApiError = require('../utils/ApiError');
const { getFaydaConfig, getFaydaStatus } = require('../config/fayda');
const { encryptPii, decryptPii, maskPii } = require('../utils/piiCrypto');
const { logAudit } = require('../utils/audit');

const JWKS_CACHE_TTL_MS = 10 * 60 * 1000;
const jwksCache = new Map(); // uri -> { expiresAt, keys }

function parseRsaPrivateKey(rawKey) {
  if (!rawKey) throw new Error('FAYDA_PRIVATE_KEY is missing');
  const trimmed = String(rawKey).trim();

  // PEM format directly
  if (trimmed.includes('BEGIN ') && trimmed.includes('PRIVATE KEY')) {
    return crypto.createPrivateKey({ key: trimmed, format: 'pem' });
  }

  // Raw JSON JWK or Base64-encoded JSON JWK
  let jsonCandidate = trimmed;
  if (!jsonCandidate.startsWith('{')) {
    const decoded = Buffer.from(trimmed, 'base64').toString('utf8').trim();
    if (decoded.includes('BEGIN ') && decoded.includes('PRIVATE KEY')) {
      return crypto.createPrivateKey({ key: decoded, format: 'pem' });
    }
    jsonCandidate = decoded;
  }

  const jwk = JSON.parse(jsonCandidate);
  return crypto.createPrivateKey({ key: jwk, format: 'jwk' });
}

function parsePublicKeyInput(rawKey) {
  if (!rawKey) return null;
  const trimmed = String(rawKey).trim();
  if (trimmed.includes('BEGIN ') && trimmed.includes('PUBLIC KEY')) {
    return crypto.createPublicKey({ key: trimmed, format: 'pem' });
  }
  const jwk = trimmed.startsWith('{')
    ? JSON.parse(trimmed)
    : JSON.parse(Buffer.from(trimmed, 'base64').toString('utf8'));
  return crypto.createPublicKey({ key: jwk, format: 'jwk' });
}

function createClientAssertion({ clientId, tokenEndpoint, privateKey, keyId }) {
  const keyObj = parseRsaPrivateKey(privateKey);
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: clientId,
    sub: clientId,
    aud: tokenEndpoint,
    iat: now,
    exp: now + 300,
    jti: crypto.randomUUID(),
  };

  return jwt.sign(payload, keyObj, {
    algorithm: 'RS256',
    ...(keyId ? { keyid: keyId } : {}),
  });
}

function buildPkcePair() {
  const codeVerifier = crypto.randomBytes(32).toString('base64url');
  const codeChallenge = crypto.createHash('sha256').update(codeVerifier).digest('base64url');
  return { codeVerifier, codeChallenge };
}

function hashFaydaSub(subToken) {
  if (!subToken) return null;
  const secret = process.env.PII_ENCRYPTION_KEY || process.env.JWT_SECRET || 'fayda-dev-hmac';
  return crypto.createHmac('sha256', secret).update(String(subToken).trim()).digest('hex');
}

function appendQueryParams(targetUrl, params) {
  try {
    const u = new URL(targetUrl);
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        u.searchParams.set(k, String(v));
      }
    });
    return u.toString();
  } catch {
    const qs = new URLSearchParams(
      Object.entries(params)
        .filter(([, v]) => v !== undefined && v !== null && v !== '')
        .map(([k, v]) => [k, String(v)])
    ).toString();
    const sep = targetUrl.includes('?') ? '&' : '?';
    return qs ? `${targetUrl}${sep}${qs}` : targetUrl;
  }
}

function validateSafeReturnUrl(returnUrl) {
  const fallbackBase = (process.env.PORTFOLIO_URL || process.env.FRONTEND_URL || 'http://localhost:3002').replace(
    /\/+$/,
    ''
  );
  if (!returnUrl) return `${fallbackBase}/booking`;
  const trimmed = String(returnUrl).trim();
  if (trimmed.startsWith('/')) {
    return `${fallbackBase}${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (!['http:', 'https:'].includes(parsed.protocol)) {
      return `${fallbackBase}/booking`;
    }
    const allowed = (process.env.ALLOWED_ORIGINS || '')
      .split(',')
      .map((o) => o.trim())
      .filter(Boolean);
    if (
      process.env.NODE_ENV !== 'production' ||
      allowed.includes(parsed.origin) ||
      parsed.origin === fallbackBase
    ) {
      return parsed.toString();
    }
  } catch {
    // fallback
  }
  return `${fallbackBase}/booking`;
}

async function createAuthorizationRequest({
  targetType = 'CHECKOUT',
  returnUrl,
  bookingId = null,
  employeeId = null,
}) {
  const config = getFaydaConfig();
  if (!config.enabled) {
    return {
      live: false,
      ...getFaydaStatus(),
    };
  }

  const safeReturnUrl = validateSafeReturnUrl(returnUrl);
  const state = crypto.randomBytes(24).toString('hex');
  const nonce = crypto.randomBytes(24).toString('hex');
  const { codeVerifier, codeChallenge } = buildPkcePair();
  const expiresAt = new Date(Date.now() + 15 * 60 * 1000);

  const session = await prisma.oidcVerificationSession.create({
    data: {
      state,
      nonce,
      codeVerifier,
      targetType,
      bookingId,
      employeeId,
      returnUrl: safeReturnUrl,
      status: 'PENDING',
      expiresAt,
    },
  });

  const claimsPayload = {
    userinfo: {
      name: { essential: true },
      given_name: { essential: false },
      family_name: { essential: false },
      birthdate: { essential: true },
      gender: { essential: true },
      phone_number: { essential: true },
      email: { essential: false },
      address: { essential: false },
      individual_id: { essential: false },
    },
  };

  const authUrl = new URL(config.authorizationEndpoint);
  authUrl.searchParams.set('client_id', config.clientId);
  authUrl.searchParams.set('response_type', 'code');
  authUrl.searchParams.set('redirect_uri', config.redirectUri);
  authUrl.searchParams.set('scope', config.scope);
  authUrl.searchParams.set('state', state);
  authUrl.searchParams.set('nonce', nonce);
  authUrl.searchParams.set('code_challenge', codeChallenge);
  authUrl.searchParams.set('code_challenge_method', 'S256');
  authUrl.searchParams.set('acr_values', config.acrValues);
  authUrl.searchParams.set('display', 'page');
  authUrl.searchParams.set('ui_locales', 'en am');
  authUrl.searchParams.set('claims', JSON.stringify(claimsPayload));

  return {
    live: true,
    sessionId: session.id,
    state,
    authorizationUrl: authUrl.toString(),
    expiresAt,
  };
}

async function fetchJwksKeys(jwksUri) {
  const cached = jwksCache.get(jwksUri);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.keys;
  }

  const res = await fetch(jwksUri, {
    headers: { Accept: 'application/json' },
  });
  if (!res.ok) {
    throw new ApiError(502, `Failed to fetch VeriFayda JWKS (${res.status})`);
  }
  const data = await res.json();
  const keys = Array.isArray(data?.keys) ? data.keys : [];
  jwksCache.set(jwksUri, { keys, expiresAt: Date.now() + JWKS_CACHE_TTL_MS });
  return keys;
}

async function exchangeCodeForTokens({ code, codeVerifier }) {
  const config = getFaydaConfig();
  const clientAssertion = createClientAssertion({
    clientId: config.clientId,
    tokenEndpoint: config.tokenEndpoint,
    privateKey: config.privateKey,
    keyId: config.keyId,
  });

  const formBody = new URLSearchParams({
    grant_type: 'authorization_code',
    code,
    redirect_uri: config.redirectUri,
    client_id: config.clientId,
    code_verifier: codeVerifier,
    client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer',
    client_assertion: clientAssertion,
  });

  const response = await fetch(config.tokenEndpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/x-www-form-urlencoded',
      Accept: 'application/json',
    },
    body: formBody.toString(),
  });

  const rawText = await response.text();
  let parsed = {};
  try {
    parsed = JSON.parse(rawText);
  } catch {
    throw new ApiError(502, 'Invalid JSON response from VeriFayda token endpoint');
  }

  if (!response.ok || !parsed.access_token) {
    throw new ApiError(
      502,
      parsed.error_description || parsed.error || `VeriFayda token exchange failed (${response.status})`
    );
  }

  return parsed;
}

async function decodeUserInfoResponse(rawBody, contentType = '', configOverride = null) {
  const config = configOverride || getFaydaConfig();
  const trimmed = String(rawBody || '').trim();
  if (!trimmed) {
    throw new ApiError(502, 'Empty userinfo response from VeriFayda');
  }

  if (contentType.includes('application/json') || trimmed.startsWith('{')) {
    return JSON.parse(trimmed);
  }

  // Signed JWT / compact JWS response (standard MOSIP eSignet /userinfo behavior)
  const decodedComplete = jwt.decode(trimmed, { complete: true });
  if (!decodedComplete || !decodedComplete.header) {
    throw new ApiError(502, 'Malformed signed JWT returned by VeriFayda /userinfo');
  }

  if (config.publicKey) {
    const pubKey = parsePublicKeyInput(config.publicKey);
    return jwt.verify(trimmed, pubKey, {
      algorithms: ['RS256', 'RS384', 'RS512', 'PS256', 'ES256'],
    });
  }

  if (config.jwksUri) {
    try {
      const keys = await fetchJwksKeys(config.jwksUri);
      const kid = decodedComplete.header.kid;
      const matched =
        (kid && keys.find((k) => k.kid === kid)) ||
        keys.find((k) => k.use === 'sig' || k.kty === 'RSA' || k.kty === 'EC');

      if (matched) {
        const pubKey = crypto.createPublicKey({ key: matched, format: 'jwk' });
        return jwt.verify(trimmed, pubKey, {
          algorithms: ['RS256', 'RS384', 'RS512', 'PS256', 'ES256'],
        });
      }
    } catch (err) {
      if (config.requireUserInfoSig) {
        throw new ApiError(502, `VeriFayda userinfo JWT verification failed: ${err.message}`);
      }
    }
  }

  if (config.requireUserInfoSig) {
    throw new ApiError(502, 'VeriFayda /userinfo JWT signature could not be verified');
  }

  return decodedComplete.payload;
}

async function fetchUserInfo(accessToken) {
  const config = getFaydaConfig();
  const response = await fetch(config.userinfoEndpoint, {
    method: 'GET',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      Accept: 'application/jwt, application/json',
    },
  });

  const rawText = await response.text();
  if (!response.ok) {
    throw new ApiError(502, `VeriFayda /userinfo failed (${response.status})`);
  }

  const contentType = response.headers.get('content-type') || '';
  return decodeUserInfoResponse(rawText, contentType, config);
}

function normalizePhone(phone) {
  if (!phone) return '';
  let clean = String(phone).replace(/[\s()-]/g, '').trim();
  if (/^0[79]\d{8}$/.test(clean)) {
    clean = `+251${clean.slice(1)}`;
  } else if (/^[79]\d{8}$/.test(clean)) {
    clean = `+251${clean}`;
  } else if (/^251[79]\d{8}$/.test(clean)) {
    clean = `+${clean}`;
  }
  return clean;
}

function normalizeBirthDate(raw) {
  if (!raw) return '';
  const cleaned = String(raw).trim().replace(/\//g, '-');
  const d = new Date(cleaned);
  if (Number.isNaN(d.getTime())) return '';
  return d.toISOString().slice(0, 10);
}

function normalizeGender(raw) {
  if (!raw) return null;
  const upper = String(raw).trim().toUpperCase();
  if (upper.startsWith('M')) return 'MALE';
  if (upper.startsWith('F')) return 'FEMALE';
  return 'OTHER';
}

function normalizeAddress(addr) {
  if (!addr) return '';
  if (typeof addr === 'string') return addr.trim();
  if (typeof addr === 'object') {
    if (addr.formatted) return String(addr.formatted).trim();
    return [addr.kebele, addr.woreda, addr.zone, addr.region, addr.country]
      .filter(Boolean)
      .join(', ');
  }
  return '';
}

function normalizeFaydaClaims(claims = {}) {
  const sub = String(claims.sub || claims.individual_id || claims.fan || '').trim();
  const fullName = String(
    claims.name ||
      [claims.given_name, claims.middle_name, claims.family_name].filter(Boolean).join(' ')
  )
    .replace(/\s+/g, ' ')
    .trim();

  const nameParts = fullName ? fullName.split(' ') : [];
  const firstName = String(claims.given_name || nameParts[0] || '').trim();
  const lastName = String(
    claims.family_name || (nameParts.length > 1 ? nameParts.slice(1).join(' ') : '')
  ).trim();

  const rawIdForMask = String(claims.individual_id || claims.fan || sub || '').trim();
  const dateOfBirth = normalizeBirthDate(claims.birthdate);
  const gender = normalizeGender(claims.gender);
  const phoneNumber = normalizePhone(claims.phone_number || claims.phone);
  const email = claims.email ? String(claims.email).trim().toLowerCase() : '';
  const address = normalizeAddress(claims.address);

  return {
    sub,
    fullName,
    firstName,
    lastName,
    dateOfBirth,
    gender,
    phoneNumber,
    email,
    address,
    nationality: claims.nationality ? String(claims.nationality).trim() : 'Ethiopian',
    idType: 'FAYDA_NATIONAL_ID',
    faydaNumberRaw: rawIdForMask,
    faydaNumberMasked: rawIdForMask ? maskPii(rawIdForMask, 4) : null,
    kycVerified: true,
    kycProvider: 'VERIFAYDA',
    verifiedAt: new Date().toISOString(),
  };
}

async function persistVerifiedFaydaIdentity({ session, normalized, req }) {
  const now = new Date(normalized.verifiedAt || Date.now());
  const subHash = hashFaydaSub(normalized.sub);
  const subEncrypted = encryptPii(normalized.sub);
  const subMasked = maskPii(normalized.sub, 4);
  const idEncrypted = encryptPii(normalized.faydaNumberRaw || normalized.sub);
  const idMasked = normalized.faydaNumberMasked || subMasked;
  const phoneEncrypted = normalized.phoneNumber ? encryptPii(normalized.phoneNumber) : null;
  const phoneMasked = normalized.phoneNumber ? maskPii(normalized.phoneNumber, 4) : null;
  const dobDate = normalized.dateOfBirth ? new Date(normalized.dateOfBirth) : null;

  if (session.bookingId) {
    const booking = await prisma.booking.findUnique({
      where: { id: session.bookingId },
      include: { occupyingGuests: true, guest: true },
    });

    if (booking) {
      if (booking.guestId) {
        await prisma.guest.update({
          where: { id: booking.guestId },
          data: {
            fullName: normalized.fullName || booking.guest?.fullName,
            firstName: normalized.firstName || booking.guest?.firstName,
            lastName: normalized.lastName || booking.guest?.lastName,
            dateOfBirth: dobDate || booking.guest?.dateOfBirth,
            gender: normalized.gender || booking.guest?.gender,
            phone: normalized.phoneNumber || booking.guest?.phone,
            email: normalized.email || booking.guest?.email,
            address: normalized.address || booking.guest?.address,
            idType: 'FAYDA_NATIONAL_ID',
            idNumberEncrypted: idEncrypted,
            idNumberMasked: idMasked,
            faydaSubTokenEncrypted: subEncrypted,
            faydaSubTokenMasked: subMasked,
            faydaSubHash: subHash,
            verifiedFullName: normalized.fullName || null,
            verifiedDob: dobDate,
            verifiedGender: normalized.gender,
            verifiedPhoneMasked: phoneMasked,
            verifiedAddress: normalized.address || null,
            kycVerified: true,
            kycProvider: 'VERIFAYDA',
            verifiedAt: now,
          },
        });
      }

      const existingPrimary =
        booking.occupyingGuests.find((o) => o.isPrimaryOccupant) || booking.occupyingGuests[0];
      const farFutureExpiry = new Date(now.getTime() + 5 * 365 * 86400000);

      if (existingPrimary) {
        await prisma.occupyingGuest.update({
          where: { id: existingPrimary.id },
          data: {
            fullName: normalized.fullName || existingPrimary.fullName,
            phoneNumber: normalized.phoneNumber || existingPrimary.phoneNumber,
            email: normalized.email || existingPrimary.email,
            permanentAddress: normalized.address || existingPrimary.permanentAddress,
            idType: 'FAYDA_NATIONAL_ID',
            idNumberEncrypted: idEncrypted || existingPrimary.idNumberEncrypted,
            idNumberMasked: idMasked || existingPrimary.idNumberMasked,
            faydaSubTokenEncrypted: subEncrypted,
            faydaSubTokenMasked: subMasked,
            faydaSubHash: subHash,
            verifiedFullName: normalized.fullName || null,
            verifiedDob: dobDate,
            verifiedGender: normalized.gender,
            verifiedPhoneEncrypted: phoneEncrypted,
            verifiedPhoneMasked: phoneMasked,
            verifiedAddress: normalized.address || null,
            kycVerified: true,
            kycProvider: 'VERIFAYDA',
            verifiedAt: now,
          },
        });
      } else {
        await prisma.occupyingGuest.create({
          data: {
            hotelId: booking.hotelId,
            bookingId: booking.id,
            isPrimaryOccupant: true,
            fullName: normalized.fullName || booking.guest?.fullName || 'Verified Fayda Guest',
            nationality: normalized.nationality || 'Ethiopian',
            guestType: booking.guestType || 'DOMESTIC',
            phoneNumber: normalized.phoneNumber || booking.guest?.phone || null,
            email: normalized.email || booking.guest?.email || null,
            idType: 'FAYDA_NATIONAL_ID',
            idNumberEncrypted: idEncrypted || 'VERIFAYDA_TOKEN',
            idNumberMasked: idMasked || '••••',
            idExpiryDate: farFutureExpiry,
            permanentAddress: normalized.address || null,
            faydaSubTokenEncrypted: subEncrypted,
            faydaSubTokenMasked: subMasked,
            faydaSubHash: subHash,
            verifiedFullName: normalized.fullName || null,
            verifiedDob: dobDate,
            verifiedGender: normalized.gender,
            verifiedPhoneEncrypted: phoneEncrypted,
            verifiedPhoneMasked: phoneMasked,
            verifiedAddress: normalized.address || null,
            kycVerified: true,
            kycProvider: 'VERIFAYDA',
            verifiedAt: now,
          },
        });
      }

      logAudit({
        hotelId: booking.hotelId,
        staffId: null,
        action: 'booking.verifayda_kyc_verified',
        resource: 'Booking',
        resourceId: booking.id,
        newValues: {
          kycProvider: 'VERIFAYDA',
          faydaSubTokenMasked: subMasked,
          verifiedAt: now.toISOString(),
        },
        req,
      });
    }
  }

  if (session.employeeId) {
    const emp = await prisma.employee.findUnique({ where: { id: session.employeeId } });
    if (emp) {
      await prisma.employee.update({
        where: { id: emp.id },
        data: {
          fullName: normalized.fullName || emp.fullName,
          gender: normalized.gender || emp.gender,
          dateOfBirth: dobDate || emp.dateOfBirth,
          phoneNumber: normalized.phoneNumber || emp.phoneNumber,
          email: normalized.email || emp.email,
          faydaId: idMasked || emp.faydaId,
          faydaSubTokenEncrypted: subEncrypted,
          faydaSubTokenMasked: subMasked,
          faydaSubHash: subHash,
          kycVerified: true,
          kycProvider: 'VERIFAYDA',
          verifiedAt: now,
        },
      });
    }
  }

  // Safe auto-fill DTO (no raw unmasked sub token persisted unprotected)
  return {
    firstName: normalized.firstName,
    lastName: normalized.lastName,
    fullName: normalized.fullName,
    dateOfBirth: normalized.dateOfBirth,
    gender: normalized.gender,
    phoneNumber: normalized.phoneNumber,
    email: normalized.email,
    address: normalized.address,
    nationality: normalized.nationality,
    idType: 'FAYDA_NATIONAL_ID',
    faydaNumberMasked: idMasked,
    faydaSubTokenMasked: subMasked,
    kycVerified: true,
    kycProvider: 'VERIFAYDA',
    verifiedAt: normalized.verifiedAt,
  };
}

async function completeFaydaCallback({ code, state, oauthError, oauthErrorDescription, req }) {
  if (!state) {
    throw new ApiError(400, 'Missing OIDC state parameter');
  }

  const session = await prisma.oidcVerificationSession.findUnique({
    where: { state: String(state) },
  });

  if (!session) {
    throw new ApiError(404, 'VeriFayda session not found or already expired');
  }

  if (session.status !== 'PENDING') {
    throw new ApiError(400, `VeriFayda session already processed (${session.status})`);
  }

  if (session.expiresAt < new Date()) {
    await prisma.oidcVerificationSession.update({
      where: { id: session.id },
      data: { status: 'FAILED', errorMessage: 'Verification session expired' },
    });
    return {
      redirectUrl: appendQueryParams(session.returnUrl, {
        fayda_status: 'error',
        fayda_error: 'Verification session expired. Please try again.',
      }),
    };
  }

  if (oauthError) {
    const errMsg = oauthErrorDescription || oauthError;
    await prisma.oidcVerificationSession.update({
      where: { id: session.id },
      data: { status: 'FAILED', errorMessage: errMsg },
    });
    return {
      redirectUrl: appendQueryParams(session.returnUrl, {
        fayda_status: 'error',
        fayda_error: errMsg,
      }),
    };
  }

  if (!code) {
    throw new ApiError(400, 'Missing OAuth2 authorization code');
  }

  const tokens = await exchangeCodeForTokens({
    code: String(code),
    codeVerifier: session.codeVerifier,
  });

  const claims = await fetchUserInfo(tokens.access_token);
  const normalized = normalizeFaydaClaims(claims);
  const safePayload = await persistVerifiedFaydaIdentity({ session, normalized, req });

  await prisma.oidcVerificationSession.update({
    where: { id: session.id },
    data: {
      status: 'VERIFIED',
      verifiedPayloadEncrypted: encryptPii(JSON.stringify(safePayload)),
    },
  });

  return {
    sessionId: session.id,
    safePayload,
    redirectUrl: appendQueryParams(session.returnUrl, {
      fayda_session: session.id,
      fayda_status: 'verified',
    }),
  };
}

async function getVerifiedSessionPayload(sessionId) {
  const session = await prisma.oidcVerificationSession.findUnique({
    where: { id: String(sessionId || '') },
  });

  if (!session) {
    throw new ApiError(404, 'VeriFayda session not found');
  }

  if (session.status === 'FAILED') {
    throw new ApiError(400, session.errorMessage || 'VeriFayda verification failed');
  }

  if (session.status === 'PENDING') {
    throw new ApiError(409, 'VeriFayda verification is still pending');
  }

  const payload = session.verifiedPayloadEncrypted
    ? JSON.parse(decryptPii(session.verifiedPayloadEncrypted))
    : null;

  return {
    sessionId: session.id,
    targetType: session.targetType,
    status: session.status,
    profile: payload,
  };
}

module.exports = {
  parseRsaPrivateKey,
  createClientAssertion,
  buildPkcePair,
  hashFaydaSub,
  createAuthorizationRequest,
  exchangeCodeForTokens,
  decodeUserInfoResponse,
  fetchUserInfo,
  normalizeFaydaClaims,
  persistVerifiedFaydaIdentity,
  completeFaydaCallback,
  getVerifiedSessionPayload,
};
