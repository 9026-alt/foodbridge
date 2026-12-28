import crypto from 'node:crypto';

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // excludes ambiguous O/0/I/1

/**
 * Generates a cryptographically secure human-friendly confirmation code
 * (e.g., "FB-7K9M-2X4P"), its SHA-256 hash for secure storage, and a safe
 * masked hint for non-sensitive UI display.
 */
export function generatePickupCode() {
  const bytes = crypto.randomBytes(8);
  let raw = '';
  for (let i = 0; i < 8; i += 1) {
    raw += CODE_ALPHABET[bytes[i] % CODE_ALPHABET.length];
  }
  const plainCode = `FB-${raw.slice(0, 4)}-${raw.slice(4, 8)}`;
  const hash = hashPickupCode(plainCode);
  const hint = `FB-****-${raw.slice(6, 8)}`;
  return { plainCode, hash, hint };
}

export function normalizePickupCode(code) {
  return String(code || '')
    .trim()
    .toUpperCase()
    .replace(/\s+/g, '');
}

export function hashPickupCode(code) {
  return crypto
    .createHash('sha256')
    .update(normalizePickupCode(code))
    .digest('hex');
}

/**
 * Constant-time comparison against stored SHA-256 hash to prevent timing attacks.
 */
export function verifyPickupCode(submittedCode, storedHash) {
  if (!submittedCode || !storedHash) return false;
  const candidateHash = hashPickupCode(submittedCode);
  const a = Buffer.from(candidateHash, 'hex');
  const b = Buffer.from(storedHash, 'hex');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}
