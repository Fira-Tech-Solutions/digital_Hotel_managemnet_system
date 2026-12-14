const crypto = require('crypto');

const PREFIX = 'enc:v1:';

function getEncryptionKey() {
  const raw = process.env.PII_ENCRYPTION_KEY || process.env.JWT_SECRET;
  if (!raw) {
    throw new Error('PII_ENCRYPTION_KEY (or fallback JWT_SECRET) must be configured to encrypt sensitive PII');
  }
  if (/^[a-fA-F0-9]{64}$/.test(raw)) {
    return Buffer.from(raw, 'hex');
  }
  return crypto.createHash('sha256').update(raw, 'utf8').digest();
}

/**
 * Encrypt sensitive PII (government ID, passport, visa number) using AES-256-GCM.
 * Format: enc:v1:<iv_base64>:<authTag_base64>:<ciphertext_base64>
 */
function encryptPii(plaintext) {
  if (plaintext === null || plaintext === undefined) return null;
  const normalized = String(plaintext).trim();
  if (!normalized) return null;
  if (normalized.startsWith(PREFIX)) return normalized;

  const key = getEncryptionKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([cipher.update(normalized, 'utf8'), cipher.final()]);
  const authTag = cipher.getAuthTag();

  return `${PREFIX}${iv.toString('base64')}:${authTag.toString('base64')}:${encrypted.toString('base64')}`;
}

/**
 * Decrypt AES-256-GCM encrypted PII payload. Intended ONLY for authorized compliance exports.
 */
function decryptPii(payload) {
  if (!payload) return null;
  const raw = String(payload);
  if (!raw.startsWith(PREFIX)) return raw;

  const parts = raw.slice(PREFIX.length).split(':');
  if (parts.length !== 3) {
    throw new Error('Corrupted encrypted PII payload');
  }

  const key = getEncryptionKey();
  const iv = Buffer.from(parts[0], 'base64');
  const authTag = Buffer.from(parts[1], 'base64');
  const ciphertext = Buffer.from(parts[2], 'base64');

  const decipher = crypto.createDecipheriv('aes-256-gcm', key, iv);
  decipher.setAuthTag(authTag);
  const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
  return decrypted.toString('utf8');
}

/**
 * Return a masked representation of sensitive ID/passport/visa numbers for staff UI views.
 * Example: "ET-1234567890" -> "•••••••••7890"
 */
function maskPii(plaintext, visibleTail = 4) {
  if (!plaintext) return '';
  const clean = String(plaintext).trim();
  if (clean.length <= visibleTail) {
    return '•'.repeat(Math.max(4, clean.length));
  }
  const hiddenLen = Math.max(4, clean.length - visibleTail);
  return `${'•'.repeat(hiddenLen)}${clean.slice(-visibleTail)}`;
}

/**
 * Redact encrypted columns from Guest & OccupyingGuest records for standard staff API responses.
 */
function redactOccupyingGuest(occupant) {
  if (!occupant) return occupant;
  const {
    idNumberEncrypted: _idEnc,
    visaNumberEncrypted: _visaEnc,
    faydaSubTokenEncrypted: _faydaEnc,
    verifiedPhoneEncrypted: _vPhoneEnc,
    faydaSubHash: _faydaHash,
    ...safe
  } = occupant;
  return safe;
}

function redactGuest(guest) {
  if (!guest) return guest;
  const {
    idNumberEncrypted: _enc,
    idNumber: _legacyRaw,
    faydaSubTokenEncrypted: _faydaEnc,
    faydaSubHash: _faydaHash,
    ...rest
  } = guest;
  return {
    ...rest,
    idNumberMasked: guest.idNumberMasked || (_legacyRaw ? maskPii(_legacyRaw) : null),
  };
}

function redactBookingForStaff(booking) {
  if (!booking) return booking;
  return {
    ...booking,
    guest: booking.guest ? redactGuest(booking.guest) : booking.guest,
    occupyingGuests: Array.isArray(booking.occupyingGuests)
      ? booking.occupyingGuests.map(redactOccupyingGuest)
      : booking.occupyingGuests,
  };
}

module.exports = {
  encryptPii,
  decryptPii,
  maskPii,
  redactOccupyingGuest,
  redactGuest,
  redactBookingForStaff,
};
