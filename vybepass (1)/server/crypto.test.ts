import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import test from 'node:test';
import {
  computeTotpCode,
  createSignedQrPayload,
  generateTotpSecret,
  hashPassword,
  signSessionToken,
  signWebhookBody,
  verifyPassword,
  verifyRazorpayCheckoutSignature,
  verifySessionToken,
  verifySignedQrPayload,
  verifyTotpCode,
  verifyWebhookSignature,
} from './crypto.ts';

test('scrypt password hashing and verification rejects invalid password', () => {
  const hash = hashPassword('VybeSecure#2026');
  assert.equal(verifyPassword('VybeSecure#2026', hash), true);
  assert.equal(verifyPassword('WrongPass', hash), false);
});

test('HMAC-SHA256 QR pass payload contains zero PII and detects tampering', () => {
  const { qrPayload, qrTokenHash } = createSignedQrPayload('pass-101', 'evt-99');
  assert.equal(qrPayload.includes('@'), false);
  assert.equal(qrTokenHash.length, 64);

  const valid = verifySignedQrPayload(qrPayload);
  assert.equal(valid.valid, true);
  assert.equal(valid.passId, 'pass-101');
  assert.equal(valid.eventId, 'evt-99');

  const tampered = `${qrPayload.slice(0, -2)}ff`;
  assert.equal(verifySignedQrPayload(tampered).valid, false);
});

test('session token signing and verification enforces integrity and MFA flag', () => {
  const token = signSessionToken('usr-super-admin', 'PLATFORM_ADMIN', { mfaVerified: true });
  const parsed = verifySessionToken(token);
  assert.ok(parsed);
  assert.equal(parsed.userId, 'usr-super-admin');
  assert.equal(parsed.role, 'PLATFORM_ADMIN');
  assert.equal(parsed.mfaVerified, true);
  assert.equal(verifySessionToken(`${token}tamper`), null);
});

test('payment webhook and Razorpay checkout HMAC verification detect tampering', () => {
  const body = JSON.stringify({ event: 'payment.captured', amount: 49900 });
  const sig = signWebhookBody(body);
  assert.equal(verifyWebhookSignature(body, sig), true);
  assert.equal(verifyWebhookSignature(`${body} `, sig), false);

  const secret = 'test_rzp_secret_key';
  const rzpOrder = 'order_123';
  const rzpPay = 'pay_456';
  const checkoutSig = crypto
    .createHmac('sha256', secret)
    .update(`${rzpOrder}|${rzpPay}`)
    .digest('hex');
  assert.equal(verifyRazorpayCheckoutSignature(rzpOrder, rzpPay, checkoutSig, secret), true);
  assert.equal(verifyRazorpayCheckoutSignature(rzpOrder, 'pay_tampered', checkoutSig, secret), false);
});

test('RFC 6238 TOTP MFA validates current token and rejects wrong codes', () => {
  const secret = generateTotpSecret();
  const code = computeTotpCode(secret);
  assert.equal(code.length, 6);
  assert.equal(verifyTotpCode(secret, code), true);
  assert.equal(verifyTotpCode(secret, '000000') && code !== '000000', false);
});
