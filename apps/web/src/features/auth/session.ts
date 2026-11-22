import { skipToken, useQuery, type QueryClient } from '@tanstack/react-query';
import {
  BootstrapSchema,
  type Bootstrap,
  type Me,
  type Partner,
  type Preferences,
} from '@purr/shared';
import { qk } from '../../app/queryKeys';
import { api } from '../../lib/api';
import { storage } from '../../lib/storage';
import { mergeServerTasks } from '../tasks/cache';
import { mergeServerFocus } from '../focus/cache';

/** What the ['bootstrap'] query holds: profiles only. Task lists live under ['tasks', …]. */
export type Session = Pick<Bootstrap, 'me' | 'partner' | 'serverTime'>;

/** Seed every key from one payload (architecture.md §6.1). Used by login and revalidation. */
export function applyBootstrap(qc: QueryClient, raw: unknown): Session {
  const b = BootstrapSchema.parse(raw);
  qc.setQueryData(qk.mine, mergeServerTasks(qc, b.tasks.mine));
  qc.setQueryData(qk.partner, b.tasks.partner);
  qc.setQueryData(qk.focusMine, mergeServerFocus(qc, b.focus.mine));
  qc.setQueryData(qk.focusPartner, b.focus.partner);
  storage.setAuthedUser(b.me.id);
  storage.setTheme(b.me.themeId);
  return { me: b.me, partner: b.partner, serverTime: b.serverTime };
}

export function bootstrapQueryFn(qc: QueryClient) {
  return async () => applyBootstrap(qc, await api.get<Bootstrap>('/bootstrap'));
}

/** Session profiles; revalidates silently in the background (AUTH-02 AC1). */
export function useSession(qc: QueryClient, enabled = true) {
  return useQuery({
    queryKey: qk.bootstrap,
    queryFn: enabled ? bootstrapQueryFn(qc) : skipToken,
    staleTime: 60_000,
    refetchOnMount: 'always',
  });
}

/** Read-only view of the cached session (never fetches). */
function useCachedSession<T>(select: (s: Session) => T): T | undefined {
  return useQuery({ queryKey: qk.bootstrap, queryFn: skipToken, select }).data;
}

export const useMe = (): Me | undefined => useCachedSession((s) => s.me);
export const usePartner = (): Partner | undefined => useCachedSession((s) => s.partner);
export const usePreferences = (): Preferences | undefined =>
  useCachedSession((s) => s.me.preferences);
