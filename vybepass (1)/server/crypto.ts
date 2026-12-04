import crypto from 'node:crypto';
import type { GlobalRole } from './types.ts';

// Runtime-generated random fallbacks ensure zero hardcoded secret keys in source code
const RUNTIME_QR_FALLBACK = crypto.randomBytes(32).toString('hex');
const RUNTIME_SESSION_FALLBACK = crypto.randomBytes(32).toString('hex');
const RUNTIME_WEBHOOK_FALLBACK = crypto.randomBytes(32).toString('hex');

function getQrSecret(): string {
  const val = process.env.VYBEPASS_QR_SIGNING_SECRET?.trim();
  return val && val !== 'change_me_in_production_64_hex_chars' ? val : RUNTIME_QR_FALLBACK;
}

function getSessionSecret(): string {
  const val = process.env.VYBEPASS_SESSION_SECRET?.trim();
  return val || RUNTIME_SESSION_FALLBACK;
}

export function getWebhookSecret(): string {
  const val = process.env.RAZORPAY_WEBHOOK_SECRET?.trim();
  return val && val !== 'rzp_webhook_secret_placeholder' ? val : RUNTIME_WEBHOOK_FALLBACK;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  if (!stored || !stored.includes(':')) return false;
  const [salt, hash] = stored.split(':');
  if (!salt || !hash) return false;
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  const expectedBuf = Buffer.from(hash, 'hex');
  const actualBuf = Buffer.from(derived, 'hex');
  if (expectedBuf.length !== actualBuf.length) return false;
  return crypto.timingSafeEqual(expectedBuf, actualBuf);
}

export interface SessionPayload {
  userId: string;
  role: GlobalRole;
  mfaVerified?: boolean;
  jti: string;
  exp: number;
}

export function signSessionToken(
  userId: string,
  role: GlobalRole,
  options: { mfaVerified?: boolean; ttlMs?: number } = {},
): string {
  const ttl = options.ttlMs ?? (role === 'PLATFORM_ADMIN' ? 1000 * 60 * 60 * 4 : 1000 * 60 * 60 * 24 * 7);
  const payload: SessionPayload = {
    userId,
    role,
    mfaVerified: Boolean(options.mfaVerified),
    jti: crypto.randomBytes(12).toString('hex'),
    exp: Date.now() + ttl,
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  return `${body}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [body, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', getSessionSecret()).update(body).digest('base64url');
  if (sig.length !== expectedSig.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expectedSig))) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.userId || !parsed.exp || parsed.exp < Date.now() || !parsed.jti) return null;
    return parsed;
  } catch {
    return null;
  }
}

/**
 * Generates an opaque, cryptographically signed QR verification token.
 * Contains zero personally identifiable information (PII).
 */
export function createSignedQrPayload(passId: string, eventId: string): {
  qrPayload: string;
  qrTokenHash: string;
} {
  const nonce = crypto.randomBytes(10).toString('hex');
  const data = `vp1.${passId}.${eventId}.${nonce}`;
  const sig = crypto.createHmac('sha256', getQrSecret()).update(data).digest('hex').slice(0, 24);
  const qrPayload = `${data}.${sig}`;
  const qrTokenHash = crypto.createHash('sha256').update(qrPayload).digest('hex');
  return { qrPayload, qrTokenHash };
}

export function verifySignedQrPayload(qrPayload: string): {
  valid: boolean;
  passId?: string;
  eventId?: string;
  qrTokenHash?: string;
} {
  const parts = qrPayload.trim().split('.');
  if (parts.length !== 5 || parts[0] !== 'vp1') {
    return { valid: false };
  }
  const [version, passId, eventId, nonce, sig] = parts;
  const data = `${version}.${passId}.${eventId}.${nonce}`;
  const expected = crypto.createHmac('sha256', getQrSecret()).update(data).digest('hex').slice(0, 24);
  if (sig.length !== expected.length) return { valid: false };
  if (!crypto.timingSafeEqual(Buffer.from(sig), Buffer.from(expected))) {
    return { valid: false };
  }
  const qrTokenHash = crypto.createHash('sha256').update(qrPayload.trim()).digest('hex');
  return { valid: true, passId, eventId, qrTokenHash };
}

export function signWebhookBody(rawBody: string): string {
  return crypto.createHmac('sha256', getWebhookSecret()).update(rawBody).digest('hex');
}

export function verifyWebhookSignature(rawBody: string, signature: string): boolean {
  const expected = signWebhookBody(rawBody);
  if (signature.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

export function verifyRazorpayCheckoutSignature(
  orderId: string,
  paymentId: string,
  signature: string,
  secret: string,
): boolean {
  const expected = crypto
    .createHmac('sha256', secret)
    .update(`${orderId}|${paymentId}`)
    .digest('hex');
  if (signature.length !== expected.length) return false;
  return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
}

// ---------------------------------------------------------------------------
// RFC 6238 TOTP Multi-Factor Authentication (HMAC-SHA1, Base32)
// ---------------------------------------------------------------------------
const BASE32_ALPHABET = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567';

export function generateTotpSecret(byteLen = 20): string {
  const bytes = crypto.randomBytes(byteLen);
  let bits = 0;
  let value = 0;
  let output = '';
  for (const byte of bytes) {
    value = (value << 8) | byte;
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) {
    output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  }
  return output;
}

function decodeBase32(input: string): Buffer {
  const clean = input.toUpperCase().replace(/[^A-Z2-7]/g, '');
  let bits = 0;
  let value = 0;
  const out: number[] = [];
  for (const ch of clean) {
    const idx = BASE32_ALPHABET.indexOf(ch);
    if (idx === -1) continue;
    value = (value << 5) | idx;
    bits += 5;
    if (bits >= 8) {
      out.push((value >>> (bits - 8)) & 0xff);
      bits -= 8;
    }
  }
  return Buffer.from(out);
}

export function computeTotpCode(secret: string, counterOffset = 0): string {
  const key = decodeBase32(secret);
  const counter = Math.floor(Date.now() / 1000 / 30) + counterOffset;
  const buf = Buffer.alloc(8);
  buf.writeBigUInt64BE(BigInt(counter));
  const hmac = crypto.createHmac('sha1', key).update(buf).digest();
  const offset = hmac[hmac.length - 1]! & 0x0f;
  const code =
    ((hmac[offset]! & 0x7f) << 24) |
    ((hmac[offset + 1]! & 0xff) << 16) |
    ((hmac[offset + 2]! & 0xff) << 8) |
    (hmac[offset + 3]! & 0xff);
  return String(code % 1_000_000).padStart(6, '0');
}

export function verifyTotpCode(secret: string, submittedCode: string): boolean {
  const clean = submittedCode.replace(/\s+/g, '');
  if (!/^\d{6}$/.test(clean) || !secret) return false;
  for (const offset of [-1, 0, 1]) {
    const candidate = computeTotpCode(secret, offset);
    if (crypto.timingSafeEqual(Buffer.from(clean), Buffer.from(candidate))) {
      return true;
    }
  }
  return false;
}

export function buildTotpUri(email: string, secret: string, issuer = 'VYBEPASS'): string {
  const label = encodeURIComponent(`${issuer}:${email}`);
  return `otpauth://totp/${label}?secret=${secret}&issuer=${encodeURIComponent(issuer)}&algorithm=SHA1&digits=6&period=30`;
}
