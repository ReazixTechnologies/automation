import jwt, { type SignOptions } from 'jsonwebtoken';
import type { Role } from '@prisma/client';
import { env } from '../config/env';

/**
 * Claims carried by the access token. Deliberately minimal — no email, no name,
 * and obviously no password material. The role is included so middleware can
 * authorize cheaply, but it is always re-checked against the database row in
 * `authenticateToken`, so a stale token cannot grant a role the user lost.
 */
export interface AccessTokenPayload {
  userId: string;
  role: Role;
}

export function signAccessToken(payload: AccessTokenPayload, remember: boolean): string {
  const options: SignOptions = {
    expiresIn: (remember ? env.jwtRememberExpiresIn : env.jwtExpiresIn) as SignOptions['expiresIn'],
    issuer: 'smartattend-pro',
    subject: payload.userId,
  };
  return jwt.sign({ userId: payload.userId, role: payload.role }, env.jwtSecret, options);
}

/** Returns the decoded payload, or `null` for any missing/expired/tampered token. */
export function verifyAccessToken(token: string): AccessTokenPayload | null {
  try {
    const decoded = jwt.verify(token, env.jwtSecret, { issuer: 'smartattend-pro' });
    if (typeof decoded === 'string' || decoded === null) return null;

    const { userId, role } = decoded as Partial<AccessTokenPayload>;
    if (typeof userId !== 'string' || typeof role !== 'string') return null;

    return { userId, role: role as Role };
  } catch {
    return null;
  }
}
