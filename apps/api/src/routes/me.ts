import { Router } from 'express';
import { PreferencesPatchSchema, type PreferencesPatch } from '@purr/shared';
import { authedUserId, requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { eventBus } from '../services/events.bus.js';
import { updatePreferences } from '../services/users.service.js';

export function meRouter() {
  const r = Router();
  r.patch('/preferences', requireAuth, validate(PreferencesPatchSchema), async (req, res) => {
    const patch = res.locals.body as PreferencesPatch;
    const me = await updatePreferences(authedUserId(req), patch);
    if (patch.themeId) {
      eventBus.publish({
        type: 'profile.updated',
        ownerId: me.id,
        themeId: me.themeId,
        mascot: me.mascot,
      });
    }
    res.json(me);
  });
  return r;
}
