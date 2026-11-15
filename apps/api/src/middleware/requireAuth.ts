import type { NextFunction, Request, Response } from 'express';
import { config } from '../config.js';
import { unauthenticated } from '../errors.js';
import { verifySession, type SessionClaims } from '../services/auth.service.js';
import { getUserById, type CachedUser } from '../services/users.service.js';

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: CachedUser;
      userId?: string;
      session?: SessionClaims;
    }
  }
}

export async function requireAuth(req: Request, _res: Response, next: NextFunction) {
  const token: unknown = req.cookies?.[config.COOKIE_NAME];
  if (typeof token !== 'string' || !token) return next(unauthenticated());
  const claims = await verifySession(token);
  if (!claims) return next(unauthenticated('session expired'));
  const user = await getUserById(claims.sub);
  if (!user || (user.sessionVersion ?? 0) !== claims.sv) {
    return next(unauthenticated('session revoked'));
  }
  req.user = user;
  req.userId = String(user._id);
  req.session = claims;
  next();
}

/** Narrow helper for handlers that run after requireAuth. */
export function authedUserId(req: Request): string {
  if (!req.userId) throw unauthenticated();
  return req.userId;
}
