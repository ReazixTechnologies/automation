import type { RequestHandler } from 'express';
import { ApiError } from '../utils/apiError';

const WINDOW_MS = 10 * 60 * 1000;
const MAX_ATTEMPTS = 20;

interface Bucket {
  count: number;
  resetAt: number;
}

/**
 * A deliberately small in-memory throttle for the credential endpoints, so a
 * script cannot sit and guess passwords. It is per-process and resets on
 * restart, which is fine for a single-instance college deployment; a shared
 * store would be the next step if the API is ever run behind more than one node.
 */
const buckets = new Map<string, Bucket>();

export const authRateLimit: RequestHandler = (req, _res, next) => {
  const key = req.ip ?? 'unknown';
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now > bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + WINDOW_MS });
    return next();
  }

  bucket.count += 1;

  if (bucket.count > MAX_ATTEMPTS) {
    return next(
      new ApiError(429, 'Too many attempts. Please wait a few minutes and try again.', {
        code: 'RATE_LIMITED',
      }),
    );
  }

  next();
};

// Drop expired buckets occasionally so the map cannot grow without bound.
const cleanup = setInterval(() => {
  const now = Date.now();
  for (const [key, bucket] of buckets) {
    if (now > bucket.resetAt) buckets.delete(key);
  }
}, WINDOW_MS);

cleanup.unref();
