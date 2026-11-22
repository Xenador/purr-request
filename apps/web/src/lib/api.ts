import { ApiErrorBodySchema, type ErrorCode } from '@purr/shared';

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: ErrorCode | 'NETWORK',
    message: string,
    readonly retryAfterSec?: number,
    readonly details?: Record<string, string>,
  ) {
    super(message);
  }
  /** 4xx (except 408/429) won't succeed on retry. */
  get retryable(): boolean {
    return (
      this.code === 'NETWORK' || this.status >= 500 || this.status === 408 || this.status === 429
    );
  }
}

let onUnauthorized: (() => void) | undefined;
/** Registered by the session module: a 401 anywhere (except login) ends the session. */
export function setUnauthorizedHandler(fn: () => void) {
  onUnauthorized = fn;
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`, {
      method,
      credentials: 'same-origin',
      headers:
        body === undefined
          ? { Accept: 'application/json' }
          : { 'Content-Type': 'application/json', Accept: 'application/json' },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
    });
  } catch {
    throw new ApiError(0, 'NETWORK', 'network unreachable');
  }
  if (res.status === 204) return undefined as T;
  const json: unknown = await res.json().catch(() => undefined);
  if (!res.ok) {
    const parsed = ApiErrorBodySchema.safeParse(json);
    const e = parsed.success ? parsed.data.error : undefined;
    const err = new ApiError(
      res.status,
      e?.code ?? (res.status >= 500 ? 'INTERNAL' : 'VALIDATION_ERROR'),
      e?.message ?? res.statusText,
      e?.retryAfterSec,
      e?.details,
    );
    if (res.status === 401 && !path.startsWith('/auth/')) onUnauthorized?.();
    throw err;
  }
  return json as T;
}

export const api = {
  get: <T>(path: string) => request<T>('GET', path),
  post: <T>(path: string, body?: unknown) => request<T>('POST', path, body ?? {}),
  patch: <T>(path: string, body: unknown) => request<T>('PATCH', path, body),
  put: <T>(path: string, body: unknown) => request<T>('PUT', path, body),
  del: <T>(path: string) => request<T>('DELETE', path),
};
