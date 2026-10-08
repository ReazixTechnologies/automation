/**
 * Thin wrapper around fetch for the SmartAttend API.
 *
 * Every call sends credentials so the httpOnly auth cookie travels with the
 * request, and every failure arrives as an `ApiRequestError` carrying the
 * message the UI should show plus any per-field messages the form can render.
 */

export class ApiRequestError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fieldErrors: Record<string, string>;

  constructor(
    status: number,
    message: string,
    options?: { code?: string; fieldErrors?: Record<string, string> },
  ) {
    super(message);
    this.name = 'ApiRequestError';
    this.status = status;
    this.code = options?.code ?? 'ERROR';
    this.fieldErrors = options?.fieldErrors ?? {};
  }

  /** True when the request never reached the server (offline, API not running). */
  get isNetworkError(): boolean {
    return this.status === 0;
  }
}

interface ApiErrorBody {
  error?: {
    code?: string;
    message?: string;
    fieldErrors?: Record<string, string>;
  };
}

const BASE_URL = import.meta.env.VITE_API_URL || '/api';

async function request<TResponse>(
  path: string,
  // `body` is widened to unknown and serialised here, so callers pass plain objects.
  init: Omit<RequestInit, 'body'> & { body?: unknown } = {},
): Promise<TResponse> {
  const { body, headers, ...rest } = init;

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...rest,
      credentials: 'include',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    throw new ApiRequestError(
      0,
      'Cannot reach the SmartAttend server. Please check your connection and try again.',
      { code: 'NETWORK_ERROR' },
    );
  }

  if (response.status === 204) return undefined as TResponse;

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const errorBody = (payload ?? {}) as ApiErrorBody;
    throw new ApiRequestError(
      response.status,
      errorBody.error?.message ?? 'Something went wrong. Please try again.',
      { code: errorBody.error?.code, fieldErrors: errorBody.error?.fieldErrors },
    );
  }

  return payload as TResponse;
}

export const api = {
  get: <T>(path: string) => request<T>(path, { method: 'GET' }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
};
