import type { ErrorRequestHandler, RequestHandler } from 'express';
import { env } from '../config/env';
import { ApiError } from '../utils/apiError';

export const notFoundHandler: RequestHandler = (req, res) => {
  res.status(404).json({
    error: { code: 'NOT_FOUND', message: `No API route matches ${req.method} ${req.originalUrl}.` },
  });
};

/**
 * Single place where errors become responses. Known `ApiError`s pass their
 * message through; anything else is logged server-side and reported as a
 * generic 500 so internal details never reach the browser.
 */
export const errorHandler: ErrorRequestHandler = (error, _req, res, _next) => {
  if (error instanceof ApiError) {
    res.status(error.status).json({
      error: {
        code: error.code,
        message: error.message,
        ...(error.fieldErrors ? { fieldErrors: error.fieldErrors } : {}),
      },
    });
    return;
  }

  if (!env.isProduction) {
    console.error('[smartattend] Unhandled error:', error);
  } else {
    console.error('[smartattend] Unhandled error:', (error as Error)?.message);
  }

  res.status(500).json({
    error: { code: 'INTERNAL_ERROR', message: 'Something went wrong. Please try again.' },
  });
};
