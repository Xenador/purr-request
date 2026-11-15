import { ERROR_STATUS, type ErrorCode } from '@purr/shared';

export class HttpError extends Error {
  readonly status: number;
  constructor(
    readonly code: ErrorCode,
    message: string,
    readonly details?: Record<string, string>,
    readonly retryAfterSec?: number,
  ) {
    super(message);
    this.status = ERROR_STATUS[code];
  }
}

export const notFound = (what = 'resource') => new HttpError('NOT_FOUND', `${what} not found`);
export const forbidden = (msg = 'not yours to change') => new HttpError('FORBIDDEN', msg);
export const unauthenticated = (msg = 'please log in') => new HttpError('UNAUTHENTICATED', msg);
