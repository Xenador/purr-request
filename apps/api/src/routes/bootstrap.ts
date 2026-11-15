import { Router } from 'express';
import { config } from '../config.js';
import { authedUserId, requireAuth } from '../middleware/requireAuth.js';
import { cookieOptions, shouldRefresh, signSession } from '../services/auth.service.js';
import { buildBootstrap } from '../services/bootstrap.service.js';

export function bootstrapRouter() {
  const r = Router();
  r.get('/', requireAuth, async (req, res) => {
    const userId = authedUserId(req);
    if (req.session && shouldRefresh(req.session)) {
      res.cookie(config.COOKIE_NAME, await signSession(userId, req.session.sv), cookieOptions());
    }
    res.json(await buildBootstrap(userId));
  });
  return r;
}
