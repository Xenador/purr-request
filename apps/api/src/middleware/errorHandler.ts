import type { NextFunction, Request, Response } from 'express';
import mongoose from 'mongoose';
import { SchemaError, type ApiErrorBody } from '@purr/shared';
import { HttpError } from '../errors.js';
import { logger } from '../logger.js';

function send(res: Response, status: number, error: ApiErrorBody['error']) {
  res.status(status).json({ error } satisfies ApiErrorBody);
}

export function notFoundHandler(_req: Request, res: Response) {
  send(res, 404, { code: 'NOT_FOUND', message: 'route not found' });
}

export function errorHandler(err: unknown, req: Request, res: Response, _next: NextFunction) {
  if (err instanceof HttpError) {
    if (err.retryAfterSec !== undefined) res.setHeader('Retry-After', String(err.retryAfterSec));
    return send(res, err.status, {
      code: err.code,
      message: err.message,
      ...(err.details ? { details: err.details } : {}),
      ...(err.retryAfterSec !== undefined ? { retryAfterSec: err.retryAfterSec } : {}),
    });
  }
  if (err instanceof SchemaError) {
    const details: Record<string, string> = {};
    for (const issue of err.issues) {
      const key = issue.path.join('.') || '_';
      details[key] ??= issue.message;
    }
    const first = err.issues[0];
    return send(res, 400, {
      code: 'VALIDATION_ERROR',
      message: first ? `${first.path.join('.') || 'body'}: ${first.message}` : 'invalid request',
      details,
    });
  }
  if (err instanceof mongoose.Error.ValidationError || err instanceof mongoose.Error.CastError) {
    return send(res, 400, { code: 'VALIDATION_ERROR', message: err.message });
  }
  const e = err as { type?: string; status?: number };
  if (e?.type === 'entity.parse.failed' || e?.type === 'entity.too.large') {
    return send(res, e.status ?? 400, { code: 'VALIDATION_ERROR', message: 'invalid JSON body' });
  }
  (req.log ?? logger).error({ err }, 'unhandled error');
  send(res, 500, { code: 'INTERNAL', message: 'something hissed on the server' });
}
