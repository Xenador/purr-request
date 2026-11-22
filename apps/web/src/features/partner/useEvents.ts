import { useEffect } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { ServerEventSchema, type FocusSession, type Task } from '@purr/shared';
import { qk } from '../../app/queryKeys';
import { useUiStore } from '../../stores/uiStore';
import type { Session } from '../auth/session';
import { removeById, upsertById } from '../tasks/cache';
import { upsertSession } from '../focus/cache';

/**
 * Live partner updates over SSE (PART-02). Native EventSource auto-reconnects;
 * on every (re)open we revalidate once. Events are applied with setQueryData —
 * no refetch.
 */
export function useEvents(enabled: boolean) {
  const qc = useQueryClient();
  useEffect(() => {
    if (!enabled || typeof EventSource === 'undefined') return;
    let opened = false;
    const es = new EventSource('/api/events', { withCredentials: true });
    es.onopen = () => {
      // First open: bootstrap just ran. Reconnects: catch up on what we missed.
      if (opened) void qc.invalidateQueries({ queryKey: qk.bootstrap });
      opened = true;
    };
    es.onmessage = (msg) => {
      let data: unknown;
      try {
        data = JSON.parse(String(msg.data));
      } catch {
        return;
      }
      const parsed = ServerEventSchema.safeParse(data);
      if (!parsed.success) return;
      const ev = parsed.data;
      const ui = useUiStore.getState();
      if (ev.type === 'task.upserted') {
        qc.setQueryData<Task[]>(qk.partner, (l = []) => upsertById(l, ev.task, true));
        ui.flashPartner(ev.task.id);
      } else if (ev.type === 'task.deleted') {
        qc.setQueryData<Task[]>(qk.partner, (l = []) => removeById(l, ev.id));
        if (ui.openTaskId === ev.id) ui.openTask(null);
      } else if (ev.type === 'profile.updated') {
        qc.setQueryData<Session>(qk.bootstrap, (s) =>
          s ? { ...s, partner: { ...s.partner, themeId: ev.themeId, mascot: ev.mascot } } : s,
        );
      } else if (ev.type === 'focus.session.upserted') {
        qc.setQueryData<FocusSession[]>(qk.focusPartner, (l = []) => upsertSession(l, ev.session));
      } else if (ev.type === 'focus.target.updated') {
        qc.setQueryData<Session>(qk.bootstrap, (s) =>
          s ? { ...s, partner: { ...s.partner, focusTargetMin: ev.targetMin } } : s,
        );
      }
    };
    return () => es.close();
  }, [enabled, qc]);
}
