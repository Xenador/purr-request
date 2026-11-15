import { useCallback } from 'react';
import { useQueryClient, type QueryClient } from '@tanstack/react-query';
import type { Me, PreferencesPatch } from '@purr/shared';
import { mk, qk } from '../../app/queryKeys';
import { api } from '../../lib/api';
import { storage } from '../../lib/storage';
import type { Session } from '../auth/session';

interface Ctx {
  prev?: Session | undefined;
}

function patchSession(s: Session, p: PreferencesPatch): Session {
  return {
    ...s,
    me: {
      ...s.me,
      ...(p.themeId ? { themeId: p.themeId } : {}),
      preferences: { ...s.me.preferences, ...(p.preferences as Partial<Me['preferences']>) },
    },
  };
}

/** PATCH /me/preferences, optimistic on the session (THEME-02, settings). */
export function registerPrefsMutation(qc: QueryClient) {
  qc.setMutationDefaults(mk.prefs, {
    mutationFn: (p: PreferencesPatch) => api.patch<Me>('/me/preferences', p),
    onMutate: (p: PreferencesPatch): Ctx => {
      const prev = qc.getQueryData<Session>(qk.bootstrap);
      if (prev) qc.setQueryData<Session>(qk.bootstrap, patchSession(prev, p));
      if (p.themeId) storage.setTheme(p.themeId);
      return { prev };
    },
    onSuccess: (me: Me) => {
      qc.setQueryData<Session>(qk.bootstrap, (s) => (s ? { ...s, me } : s));
    },
    onError: (_e: unknown, p: PreferencesPatch, ctx: Ctx | undefined) => {
      // Surgical: revert only the changed keys.
      const prev = ctx?.prev;
      if (!prev) return;
      qc.setQueryData<Session>(qk.bootstrap, (s) => {
        if (!s) return s;
        const revert: PreferencesPatch = {};
        if (p.themeId) revert.themeId = prev.me.themeId;
        if (p.preferences) {
          revert.preferences = Object.fromEntries(
            Object.keys(p.preferences).map((k) => [
              k,
              prev.me.preferences[k as keyof Me['preferences']],
            ]),
          );
        }
        return patchSession(s, revert);
      });
    },
    retry: 3,
    networkMode: 'offlineFirst',
    scope: { id: 'me' },
  });
}

export function useUpdatePreferences() {
  const qc = useQueryClient();
  return useCallback(
    (p: PreferencesPatch) => {
      const m = qc.getMutationCache().build(qc, { mutationKey: mk.prefs });
      return (m.execute as (v: PreferencesPatch) => Promise<unknown>)(p).catch(() => undefined);
    },
    [qc],
  );
}
