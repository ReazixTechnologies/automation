import type { NextFunction, Request, RequestHandler, Response } from 'express';
import type { Role } from '@prisma/client';
import { ApiError } from '../utils/apiError';
import { verifyAccessToken } from '../utils/jwt';
import { AUTH_COOKIE_NAME } from '../modules/auth/auth.cookie';
import { findActiveUserById } from '../modules/auth/auth.service';

/** Reads the token from the httpOnly cookie, falling back to a Bearer header. */
function extractToken(req: Request): string | null {
  const fromCookie = req.cookies?.[AUTH_COOKIE_NAME];
  if (typeof fromCookie === 'string' && fromCookie.length > 0) return fromCookie;

  const header = req.headers.authorization;
  if (header?.startsWith('Bearer ')) {
    const token = header.slice('Bearer '.length).trim();
    if (token.length > 0) return token;
  }

  return null;
}

/**
 * Verifies the JWT and attaches the *database* user to the request.
 *
 * The token's role claim is never trusted on its own: the row is re-read on
 * every request, so a deactivated or demoted user loses access immediately
 * instead of keeping it until their token expires.
 */
export async function authenticateToken(
  req: Request,
  _res: Response,
  next: NextFunction,
): Promise<void> {
  try {
    const token = extractToken(req);
    if (!token) throw ApiError.unauthorized('You are not signed in.');

    const payload = verifyAccessToken(token);
    if (!payload) throw ApiError.unauthorized('Your session has expired. Please sign in again.');

    const user = await findActiveUserById(payload.userId);
    if (!user) throw ApiError.unauthorized('Your session is no longer valid. Please sign in again.');

    req.user = user;
    next();
  } catch (error) {
    next(error);
  }
}

/**
 * Restricts a route to the given roles. Must run after `authenticateToken`.
 *
 *   router.get('/reports', authenticateToken, authorizeRole('ADMIN'), handler)
 */
export function authorizeRole(...roles: Role[]): RequestHandler {
  return (req, _res, next) => {
    if (!req.user) return next(ApiError.unauthorized());
    if (!roles.includes(req.user.role)) {
      return next(ApiError.forbidden('You do not have permission to access this resource.'));
    }
    next();
  };
}
