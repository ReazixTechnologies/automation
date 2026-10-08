import type { CookieOptions, Response } from 'express';
import { env } from '../../config/env';

export const AUTH_COOKIE_NAME = 'sap_token';

const TWELVE_HOURS_MS = 12 * 60 * 60 * 1000;
const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * The JWT is delivered in an httpOnly cookie rather than localStorage, so page
 * scripts can never read it and logout can genuinely revoke the browser's copy.
 */
function baseOptions(): CookieOptions {
  return {
    httpOnly: true,
    sameSite: 'lax',
    secure: env.isProduction,
    path: '/',
  };
}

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
