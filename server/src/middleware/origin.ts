import type { RequestHandler } from 'express';
import type { CorsOptions } from 'cors';
import { env } from '../config/env';
import { ApiError } from '../utils/apiError';

// The Vite dev server, by both names, so local development keeps working
// without listing it in CLIENT_ORIGIN. Never allowed in production.
const DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173'];

/** Exact-match allow-list: CLIENT_ORIGIN, plus the dev server outside production. */
export function isAllowedOrigin(origin: string): boolean {
  return env.clientOrigins.includes(origin) || (!env.isProduction && DEV_ORIGINS.includes(origin));
}

/**
 * CORS for credentialed requests: reflects only an allowed origin (never "*"),
 * and sends no CORS headers at all for any other origin, so the browser
 * refuses to expose the response to that page. Requests without an Origin
 * header (same-origin navigation, curl, health checks) are not CORS requests.
 */
export const corsOptions: CorsOptions = {
  origin: (origin, callback) => callback(null, !origin || isAllowedOrigin(origin)),
  credentials: true,
};

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * CSRF guard for the cross-site (SameSite=None) cookie: a state-changing
 * request whose Origin header names a site that isn't allowed is refused
 * before it reaches any route. Browsers always send Origin on cross-origin
 * POST/PUT/PATCH/DELETE, including plain HTML form posts that skip CORS
 * preflight — which is exactly the case CORS alone cannot stop.
 */
export const rejectForeignOrigins: RequestHandler = (req, _res, next) => {
  const origin = req.headers.origin;
  if (SAFE_METHODS.has(req.method) || !origin || isAllowedOrigin(origin)) return next();
  next(new ApiError(403, 'This request came from a site that is not allowed to use the SmartAttend API.', { code: 'ORIGIN_NOT_ALLOWED' }));
};
