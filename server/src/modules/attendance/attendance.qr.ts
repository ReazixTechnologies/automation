import { createHmac, randomBytes, timingSafeEqual } from 'node:crypto';
import { env } from '../../config/env';

/**
 * Dynamic QR tokens.
 *
 * A QR payload looks like `SAP1.<sessionId>.<mac>`, where
 *
 *   mac = HMAC-SHA256(qrKey, "<sessionId>.<nonce>")
 *
 * and `nonce` is 32 bytes of CSPRNG output stored on the session row
 * (`qrNonce`). Rotating the QR replaces the nonce, so every previously shown
 * QR stops verifying the instant the new one is issued — there is no list of
 * "old tokens" to expire, they simply no longer match.
 *
 * The database never holds the token itself: without `qrKey` (derived from
 * the server's JWT secret, never stored) a database read cannot produce a
 * valid QR. The payload carries only the session id — no student, teacher or
 * subject data.
 */

const TOKEN_PREFIX = 'SAP1';
const TOKEN_PATTERN = /^SAP1\.([a-z0-9]{20,40})\.([A-Za-z0-9_-]{43})$/;

// A key dedicated to QR tokens, domain-separated from the JWT signing key it
// is derived from so the two can never be confused for one another.
const qrKey = createHmac('sha256', env.jwtSecret).update('smartattend:attendance-qr:v1').digest();

function macFor(sessionId: string, nonce: string): string {
  return createHmac('sha256', qrKey).update(`${sessionId}.${nonce}`).digest('base64url');
}

export function generateQrNonce(): string {
  return randomBytes(32).toString('base64url');
}

export function buildQrToken(sessionId: string, nonce: string): string {
  return `${TOKEN_PREFIX}.${sessionId}.${macFor(sessionId, nonce)}`;
}

export interface ParsedQrToken {
  sessionId: string;
  mac: string;
}

/** Shape check only — says nothing about whether the token is currently valid. */
export function parseQrToken(token: string): ParsedQrToken | null {
  const [, sessionId, mac] = TOKEN_PATTERN.exec(token.trim()) ?? [];
  if (!sessionId || !mac) return null;
  return { sessionId, mac };
}

/** True only when `mac` was issued for this session's *current* nonce. */
export function qrMacMatches(sessionId: string, nonce: string, mac: string): boolean {
  const expected = Buffer.from(macFor(sessionId, nonce));
  const received = Buffer.from(mac);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
