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

/**
 * Where API requests go. Every server route lives under "/api", and the
 * request paths in this app never include it (e.g. "/auth/login").
 *
 *   - Unset: "/api" on the same origin — the Vite dev proxy locally.
 *   - VITE_API_URL set (e.g. the deployed backend): accepted with or without a
 *     trailing "/api" and trailing slashes, so "https://host",
 *     "https://host/" and "https://host/api" all become "https://host/api" —
 *     never "/api/api" and never a missing "/api".
 */
export function resolveApiBaseUrl(raw: string | undefined): string {
  const value = raw?.trim().replace(/\/+$/, '');
  if (!value) return '/api';
  return value.endsWith('/api') ? value : `${value}/api`;
}

const BASE_URL = resolveApiBaseUrl(import.meta.env.VITE_API_URL);

export interface RequestOptions {
  /** Abort and report a network-style error if the server hasn't answered in time. */
  timeoutMs?: number;
  /** Lets a caller cancel the request, e.g. when a polling page unmounts. */
  signal?: AbortSignal;
}

async function request<TResponse>(
  path: string,
  // `body` is widened to unknown and serialised here, so callers pass plain objects.
  init: Omit<RequestInit, 'body' | 'signal'> & { body?: unknown } & RequestOptions = {},
): Promise<TResponse> {
  const { body, headers, timeoutMs, signal, ...rest } = init;

  const controller = new AbortController();
  let timedOut = false;
  const timer = timeoutMs
    ? window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, timeoutMs)
    : undefined;
  const onCallerAbort = () => controller.abort();
  signal?.addEventListener('abort', onCallerAbort);

  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...rest,
      signal: controller.signal,
      credentials: 'include',
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...headers,
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
    });
  } catch {
    if (timedOut) {
      throw new ApiRequestError(0, 'The SmartAttend server took too long to respond.', { code: 'TIMEOUT' });
    }
    if (signal?.aborted) throw new ApiRequestError(0, 'The request was cancelled.', { code: 'ABORTED' });
    throw new ApiRequestError(
      0,
      'Cannot reach the SmartAttend server. Please check your connection and try again.',
      { code: 'NETWORK_ERROR' },
    );
  } finally {
    window.clearTimeout(timer);
    signal?.removeEventListener('abort', onCallerAbort);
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
  get: <T>(path: string, options?: RequestOptions) => request<T>(path, { method: 'GET', ...options }),
  post: <T>(path: string, body?: unknown) => request<T>(path, { method: 'POST', body }),
  put: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown) => request<T>(path, { method: 'PATCH', body }),
  delete: <T>(path: string) => request<T>(path, { method: 'DELETE' }),
};

/**
 * Module 8 — downloads a server-generated file (Excel/PDF report) with the
 * auth cookie and saves it under the filename the server chose. Failures
 * arrive as ApiRequestError, exactly like JSON requests.
 */
export async function downloadFile(path: string): Promise<string> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, { credentials: 'include' });
  } catch {
    throw new ApiRequestError(0, 'Cannot reach the SmartAttend server. Please check your connection and try again.', {
      code: 'NETWORK_ERROR',
    });
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as ApiErrorBody;
    throw new ApiRequestError(response.status, body.error?.message ?? 'The report could not be generated.', {
      code: body.error?.code,
    });
  }
  const disposition = response.headers.get('Content-Disposition') ?? '';
  const filename = /filename="([^"]+)"/.exec(disposition)?.[1] ?? 'SmartAttend_Report';
  const url = URL.createObjectURL(await response.blob());
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}
