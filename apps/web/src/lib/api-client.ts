export class ApiError extends Error {
  public readonly status: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly issues?: Array<{ path: string; message: string }>;

  constructor(
    status: number,
    message: string,
    code = 'API_ERROR',
    details?: unknown,
    issues?: Array<{ path: string; message: string }>
  ) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
    this.details = details;
    this.issues = issues;
  }
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL ?? '/api/v1';

let refreshPromise: Promise<boolean> | null = null;

async function attemptTokenRefresh(): Promise<boolean> {
  if (!refreshPromise) {
    refreshPromise = fetch(`${API_BASE}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((res) => res.ok)
      .catch(() => false)
      .finally(() => {
        refreshPromise = null;
      });
  }
  return refreshPromise;
}

export interface ApiFetchOptions extends Omit<RequestInit, 'body'> {
  body?: unknown;
  skipAuthRefresh?: boolean;
}

export async function apiFetch<T>(
  path: string,
  options: ApiFetchOptions = {}
): Promise<T> {
  const { body, headers, skipAuthRefresh = false, ...rest } = options;
  const isFormData =
    typeof FormData !== 'undefined' && body instanceof FormData;

  const requestHeaders = new Headers(headers);
  if (!isFormData && body !== undefined && !requestHeaders.has('Content-Type')) {
    requestHeaders.set('Content-Type', 'application/json');
  }

  const doFetch = () =>
    fetch(`${API_BASE}${path}`, {
      ...rest,
      headers: requestHeaders,
      credentials: 'include',
      body:
        body === undefined
          ? undefined
          : isFormData
            ? (body as FormData)
            : JSON.stringify(body),
    });

  let response = await doFetch();

  // Automatic single-flight refresh retry on expired access cookie
  if (
    response.status === 401 &&
    !skipAuthRefresh &&
    !path.startsWith('/auth/login') &&
    !path.startsWith('/auth/register') &&
    !path.startsWith('/auth/refresh')
  ) {
    const refreshed = await attemptTokenRefresh();
    if (refreshed) {
      response = await doFetch();
    }
  }

  const text = await response.text();
  let payload: Record<string, unknown> = {};
  if (text) {
    try {
      payload = JSON.parse(text) as Record<string, unknown>;
    } catch {
      throw new ApiError(
        response.status,
        response.ok
          ? 'Invalid JSON response from server'
          : `Request failed (${response.status})`,
        'INVALID_RESPONSE'
      );
    }
  }

  if (!response.ok) {
    const errObj = (payload.error ?? {}) as {
      code?: string;
      message?: string;
      details?: unknown;
      issues?: Array<{ path: string; message: string }>;
    };
    throw new ApiError(
      response.status,
      errObj.message ?? `Request failed (${response.status})`,
      errObj.code ?? 'API_ERROR',
      errObj.details,
      errObj.issues
    );
  }

  return payload as T;
}
