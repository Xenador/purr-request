import { rateLimit, ipKeyGenerator } from 'express-rate-limit';
import { LOGIN_MAX_ATTEMPTS, LOGIN_WINDOW_MS } from '@purr/shared';
import { HttpError } from '../errors.js';

/**
 * Login throttle (AUTH-01 AC3): 5 failed attempts per 15 min per IP + username.
 * Successful logins don't count.
 */
export function createLoginLimiter() {
  return rateLimit({
    windowMs: LOGIN_WINDOW_MS,
    limit: LOGIN_MAX_ATTEMPTS,
    skipSuccessfulRequests: true,
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    keyGenerator: (req) => {
      const body: unknown = req.body;
      const raw =
        body && typeof body === 'object' && 'username' in body ? String(body.username) : '';
      return `${ipKeyGenerator(req.ip ?? '0.0.0.0')}|${raw.trim().toLowerCase().slice(0, 40)}`;
    },
    handler: (req, _res, next, options) => {
      const resetTime = (req as { rateLimit?: { resetTime?: Date } }).rateLimit?.resetTime;
      const retryAfterSec = Math.max(
        1,
        Math.ceil(((resetTime?.getTime() ?? Date.now() + options.windowMs) - Date.now()) / 1000),
      );
      next(new HttpError('RATE_LIMITED', 'too many login attempts', undefined, retryAfterSec));
    },
  });
}
