import { Router } from 'express';
import { LoginSchema, type Login } from '@purr/shared';
import { config } from '../config.js';
import { unauthenticated } from '../errors.js';
import { createLoginLimiter } from '../middleware/rateLimit.js';
import { validate } from '../middleware/validate.js';
import { cookieOptions, signSession, verifyCredentials } from '../services/auth.service.js';
import { buildBootstrap } from '../services/bootstrap.service.js';
import { listPublicUsers } from '../services/users.service.js';

export function authRouter() {
  const r = Router();

  /** One round trip: credentials in, cookie + full bootstrap out (AUTH-01 AC5). */
  r.post('/login', createLoginLimiter(), validate(LoginSchema), async (_req, res) => {
    const { username, password } = res.locals.body as Login;
    const result = await verifyCredentials(username, password);
    // Generic message: never say which field was wrong (AUTH-01 AC2).
    if (!result) throw unauthenticated('wrong username or password');
    const token = await signSession(result.id, result.sessionVersion);
    const bootstrap = await buildBootstrap(result.id);
    res.cookie(config.COOKIE_NAME, token, cookieOptions());
    res.json(bootstrap);
  });

  r.post('/logout', (_req, res) => {
    const { maxAge: _maxAge, ...opts } = cookieOptions();
    res.clearCookie(config.COOKIE_NAME, opts);
    res.status(204).end();
  });

  /** Public: powers the cat-avatar picker (Q3). */
  r.get('/users', async (_req, res) => {
    res.json(await listPublicUsers());
  });

  return r;
}
