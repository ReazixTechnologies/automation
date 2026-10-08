import type { Request } from 'express';
import { ZodError } from 'zod';
import { ApiError } from '../utils/apiError';

/**
 * Shared by every Module 3 controller. Mirrors the pattern already
 * established in `students.controller.ts` (not extracted from there to
 * avoid touching working Module 2 code — see spec §1).
 */

export function toFieldErrors(error: ZodError): Record<string, string> {
  const fieldErrors: Record<string, string> = {};
  for (const issue of error.issues) {
    const field = issue.path[0];
    if (typeof field === 'string' && !(field in fieldErrors)) {
      fieldErrors[field] = issue.message;
    }
  }
  return fieldErrors;
}

export function badRequestFrom(error: ZodError): ApiError {
  const fieldErrors = toFieldErrors(error);
  return ApiError.badRequest(
    Object.values(fieldErrors)[0] ?? 'Please check the form and try again.',
    fieldErrors,
  );
}

/** Express types a route param as possibly undefined; the route pattern guarantees it isn't. */
export function requireParam(req: Request, name: string): string {
  const value = req.params[name];
  if (!value) throw ApiError.badRequest(`Missing required "${name}" parameter.`);
  return value;
}
