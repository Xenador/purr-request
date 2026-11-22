import type { QueryClient } from '@tanstack/react-query';
import {
  applyFocusAction,
  isActiveFocus,
  isFocusActionApplied,
  type FocusSession,
  type Me,
} from '@purr/shared';
import { FOCUS_SCOPE, mk, qk } from '../../app/queryKeys';
import { api, ApiError } from '../../lib/api';
import type { Session } from '../auth/session';
import {
  getMyFocus,
  pendingFocusIds,
  removeSession,
  setMyFocus,
  upsertSession,
  type FocusVars,
} from './cache';
import { reportFocusFailure } from './feedback';

/**
 * Optimistic focus mutations (docs/focus-sessions.md §6). The cache is updated with the same
 * shared state machine the server runs, so the clock never waits for the network.
 */
interface Ctx {
  /** Sessions this mutation touched, as they were before. */
  prev: FocusSession[];
  prevTarget?: number | undefined;
}

const retry = (count: number, err: unknown) =>
  count < 3 && (!(err instanceof ApiError) || err.retryable);
const retryDelay = (n: number) => Math.min(1000 * 2 ** n, 8000);

function send(v: FocusVars): Promise<FocusSession | Me> {
  switch (v.kind) {
    case 'start':
      return api.post<FocusSession>('/focus/sessions', v.input);
    case 'action':
      return api.patch<FocusSession>(`/focus/sessions/${v.id}`, { action: v.action, at: v.at });
    case 'target':
      return api.put<Me>('/focus/target', { targetMin: v.targetMin });
  }
}

function onMutate(qc: QueryClient, v: FocusVars): Ctx {
  const list = getMyFocus(qc);
  switch (v.kind) {
    case 'start': {
      const at = Date.parse(v.input.startedAt);
      const me = qc.getQueryData<Session>(qk.bootstrap)?.me;
      // Only one active session: the server stops the previous one at the new start time.
      const others = list.filter((s) => isActiveFocus(s));
      setMyFocus(qc, (l) => {
        let next = l;
        for (const s of others) next = upsertSession(next, applyFocusAction(s, 'stop', at));
        return upsertSession(next, {
          ...v.input,
          ownerId: me?.id ?? '',
          pausedAt: null,
          pausedMs: 0,
          endedAt: null,
          status: 'running',
          updatedAt: v.input.startedAt,
        });
      });
      return { prev: others };
    }
    case 'action': {
      const prev = list.find((s) => s.id === v.id);
      if (!prev || isFocusActionApplied(prev, v.action) || !isActiveFocus(prev))
        return { prev: [] };
      setMyFocus(qc, (l) => upsertSession(l, applyFocusAction(prev, v.action, Date.parse(v.at))));
      return { prev: [prev] };
    }
    case 'target': {
      const prevTarget = qc.getQueryData<Session>(qk.bootstrap)?.me.focusTargetMin;
      qc.setQueryData<Session>(qk.bootstrap, (s) =>
        s ? { ...s, me: { ...s.me, focusTargetMin: v.targetMin } } : s,
      );
      return { prev: [], prevTarget };
    }
  }
}

function onSuccess(qc: QueryClient, data: FocusSession | Me, v: FocusVars, self: unknown) {
  if (v.kind === 'target') {
    qc.setQueryData<Session>(qk.bootstrap, (s) => (s ? { ...s, me: data as Me } : s));
    return;
  }
  const session = data as FocusSession;
  // Another queued change to the same session? Keep the optimistic version until it lands.
  if (pendingFocusIds(qc, self).has(session.id)) return;
  setMyFocus(qc, (l) => upsertSession(l, session)); // reconcile one entity; no refetch
}

function rollback(qc: QueryClient, v: FocusVars, ctx: Ctx | undefined) {
  if (!ctx) {
    // Resumed after a reload: no snapshot. Ask the server for the truth (silently).
    void qc.invalidateQueries({ queryKey: qk.bootstrap });
    return;
  }
  if (v.kind === 'target') {
    const prevTarget = ctx.prevTarget;
    if (prevTarget !== undefined) {
      qc.setQueryData<Session>(qk.bootstrap, (s) =>
        s ? { ...s, me: { ...s.me, focusTargetMin: prevTarget } } : s,
      );
    }
    return;
  }
  setMyFocus(qc, (l) => {
    let next = v.kind === 'start' ? removeSession(l, v.input.id) : l;
    for (const s of ctx.prev) next = upsertSession(next, s);
    return next;
  });
}

export const focusKeyFor = (v: FocusVars) =>
  v.kind === 'start' ? mk.focusStart : v.kind === 'action' ? mk.focusAction : mk.focusTarget;

/** Registered as defaults so paused/offline focus mutations resume after a reload. */
export function registerFocusMutations(qc: QueryClient) {
  for (const key of [mk.focusStart, mk.focusAction, mk.focusTarget]) {
    qc.setMutationDefaults(key, {
      mutationFn: (v: FocusVars) => send(v),
      onMutate: (v: FocusVars) => onMutate(qc, v),
      onSuccess: (data: FocusSession | Me, v: FocusVars) => {
        const self = qc
          .getMutationCache()
          .getAll()
          .find((m) => m.state.variables === v);
        onSuccess(qc, data, v, self);
      },
      onError: (err: unknown, v: FocusVars, ctx: Ctx | undefined) => {
        rollback(qc, v, ctx);
        reportFocusFailure(v, err);
      },
      retry,
      retryDelay,
      networkMode: 'offlineFirst',
      scope: FOCUS_SCOPE,
    });
  }
}
