import { cookies } from 'next/headers';
import { ApiError } from './api-client';

const INTERNAL_API_BASE = `${process.env.API_INTERNAL_URL ?? 'http://localhost:4000'}/api/v1`;

export async function serverApiFetch<T>(
  path: string,
  options: { forwardCookies?: boolean; revalidate?: number | false } = {}
): Promise<T> {
  const headers = new Headers({
    Accept: 'application/json',
  });

  if (options.forwardCookies) {
    const cookieStore = await cookies();
    const cookieHeader = cookieStore
      .getAll()
      .map((c) => `${c.name}=${c.value}`)
      .join('; ');
    if (cookieHeader) {
      headers.set('Cookie', cookieHeader);
    }
  }

  const response = await fetch(`${INTERNAL_API_BASE}${path}`, {
    headers,
    cache: options.revalidate === false ? 'no-store' : undefined,
    next:
      typeof options.revalidate === 'number'
        ? { revalidate: options.revalidate }
        : undefined,
  });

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
          : `Server API request failed (${response.status})`,
        'INVALID_RESPONSE'
      );
    }
  }

  if (!response.ok) {
    const errObj = (payload.error ?? {}) as { code?: string; message?: string };
    throw new ApiError(
      response.status,
      errObj.message ?? `Server API request failed (${response.status})`,
      errObj.code ?? 'API_ERROR'
    );
  }

  return payload as T;
}
