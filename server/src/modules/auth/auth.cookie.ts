import type { CookieOptions, Response } from 'express';
import { env } from '../../config/env';

export const AUTH_COOKIE_NAME = 'sap_token';

const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * The JWT is delivered in an httpOnly cookie rather than localStorage, so page
 * scripts can never read it and logout can genuinely revoke the browser's copy.
 *
 * Production: the frontend (Vercel) and API (Render) are different sites, so
 * the cookie must be `SameSite=None; Secure` to be sent on the frontend's
 * credentialed requests. `Partitioned` (CHIPS) keeps it working in browsers
 * that block unpartitioned third-party cookies; browsers that don't know the
 * attribute ignore it. Cross-site request forgery is blocked separately by
 * the origin check in middleware/origin.ts.
 *
 * Development: same-origin through the Vite proxy, so `SameSite=Lax` over
 * plain http://localhost, as before.
 *
 * Setting and clearing share these attributes — a browser only deletes a
 * cookie when they match.
 */
export function authCookieOptions(): CookieOptions {
  if (env.isProduction) {
    return { httpOnly: true, sameSite: 'none', secure: true, partitioned: true, path: '/' };
  }
  return { httpOnly: true, sameSite: 'lax', secure: false, path: '/' };
}

const baseOptions = authCookieOptions;

export function setAuthCookie(res: Response, token: string, remember: boolean): void {
  res.cookie(AUTH_COOKIE_NAME, token, {
    ...baseOptions(),
    // "Remember me" makes it a persistent cookie; otherwise it expires with the
    // shorter token lifetime issued alongside it.
    maxAge: remember ? THIRTY_DAYS_MS : TWELVE_HOURS_MS,
  });
}

export function clearAuthCookie(res: Response): void {
  res.clearCookie(AUTH_COOKIE_NAME, baseOptions());
}
