import { Router } from 'express';
import type { ServerEvent } from '@purr/shared';
import { authedUserId, requireAuth } from '../middleware/requireAuth.js';
import { eventBus } from '../services/events.bus.js';
import { getPartner } from '../services/users.service.js';

export const HEARTBEAT_MS = 25_000;

/** SSE stream of the partner's changes (architecture.md §7). Not compressed. */
export function eventsRouter(heartbeatMs = HEARTBEAT_MS) {
  const r = Router();
  r.get('/', requireAuth, async (req, res) => {
    const partnerId = String((await getPartner(authedUserId(req)))._id);

    res.status(200).set({
      'Content-Type': 'text/event-stream; charset=utf-8',
      'Cache-Control': 'no-cache, no-transform',
      Connection: 'keep-alive',
      'X-Accel-Buffering': 'no',
    });
    res.flushHeaders();
    res.write('retry: 3000\n: connected\n\n');

    const send = (event: ServerEvent) => {
      if (event.ownerId !== partnerId) return;
      res.write(`data: ${JSON.stringify(event)}\n\n`);
    };
    const unsubscribe = eventBus.subscribe(send);
    const ping = setInterval(() => res.write(': ping\n\n'), heartbeatMs);

    req.on('close', () => {
      clearInterval(ping);
      unsubscribe();
    });
  });
  return r;
}
