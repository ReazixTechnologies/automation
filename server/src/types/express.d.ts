import type { SafeUser } from '../modules/auth/auth.service';

declare global {
  namespace Express {
    interface Request {
      /** Populated by `authenticateToken` from the database, never from the request body. */
      user?: SafeUser;
    }
  }
}

export {};
