import { Router } from 'express';
import {
  FocusActionSchema,
  FocusIdParamsSchema,
  FocusStartSchema,
  FocusTargetSchema,
  type FocusActionInput,
  type FocusStart,
  type FocusTarget,
} from '@purr/shared';
import { authedUserId, requireAuth } from '../middleware/requireAuth.js';
import { validate } from '../middleware/validate.js';
import { eventBus } from '../services/events.bus.js';
import { actOnFocus, startFocus } from '../services/focus.service.js';
import { setFocusTarget } from '../services/users.service.js';

/** Focus sessions (FOCUS-01…08). Contract: docs/focus-sessions.md. */
export function focusRouter() {
  const r = Router();
  r.use(requireAuth);

  r.post('/sessions', validate(FocusStartSchema), async (req, res) => {
    const { session, created } = await startFocus(authedUserId(req), res.locals.body as FocusStart);
    res.status(created ? 201 : 200).json(session);
  });

  r.patch(
    '/sessions/:id',
    validate(FocusIdParamsSchema, 'params'),
    validate(FocusActionSchema),
    async (req, res) => {
      const { id } = res.locals.params as { id: string };
      res.json(await actOnFocus(authedUserId(req), id, res.locals.body as FocusActionInput));
    },
  );

  r.put('/target', validate(FocusTargetSchema), async (req, res) => {
    const { targetMin } = res.locals.body as FocusTarget;
    const me = await setFocusTarget(authedUserId(req), targetMin);
    eventBus.publish({ type: 'focus.target.updated', ownerId: me.id, targetMin });
    res.json(me);
  });

  return r;
}
