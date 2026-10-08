/**
 * An error that is safe to send to the client. Anything thrown that is *not*
 * an ApiError is treated as unexpected and reported as a generic 500, so
 * internal details (stack traces, database messages) never leak.
 */
export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors?: Record<string, string>;

  constructor(
    status: number,
    message: string,
    options?: { code?: string; fieldErrors?: Record<string, string> },
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = options?.code ?? 'ERROR';
    this.fieldErrors = options?.fieldErrors;
  }

  static badRequest(message: string, fieldErrors?: Record<string, string>) {
    return new ApiError(400, message, { code: 'BAD_REQUEST', fieldErrors });
  }

  static unauthorized(message = 'You are not signed in.') {
    return new ApiError(401, message, { code: 'UNAUTHORIZED' });
  }

  static forbidden(message = 'You do not have permission to do that.') {
    return new ApiError(403, message, { code: 'FORBIDDEN' });
  }

  static conflict(message: string, fieldErrors?: Record<string, string>) {
    return new ApiError(409, message, { code: 'CONFLICT', fieldErrors });
  }

  static notFound(message = 'The requested resource could not be found.') {
    return new ApiError(404, message, { code: 'NOT_FOUND' });
  }
}
