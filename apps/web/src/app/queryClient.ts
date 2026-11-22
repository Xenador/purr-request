import { QueryClient, type Mutation } from '@tanstack/react-query';
import { createAsyncStoragePersister } from '@tanstack/query-async-storage-persister';
import type { PersistedClient } from '@tanstack/react-query-persist-client';
import { del, get, set } from 'idb-keyval';
import { registerTaskMutations, keyFor } from '../features/tasks/mutations';
import { registerPrefsMutation } from '../features/theme/prefs';
import { focusKeyFor, registerFocusMutations } from '../features/focus/mutations';
import type { FocusVars } from '../features/focus/cache';
import type { TaskMutationVars } from '../features/tasks/cache';

const DAY = 24 * 60 * 60 * 1000;
export const CACHE_MAX_AGE = 30 * DAY;
const IDB_KEY = 'purr-query-cache';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      // Infinity, not 30 days: setTimeout overflows above ~24.8 days and would GC instantly.
      gcTime: Infinity,
      staleTime: 30_000,
      retry: 1,
      refetchOnWindowFocus: true,
      networkMode: 'offlineFirst',
    },
    mutations: { networkMode: 'offlineFirst', gcTime: 60_000 },
  },
});

registerTaskMutations(queryClient);
registerPrefsMutation(queryClient);
registerFocusMutations(queryClient);

/** Run an own-task mutation (optimistic, queued, retried) from anywhere. */
export function runTask(v: TaskMutationVars): Promise<unknown> {
  const mutation = queryClient
    .getMutationCache()
    .build(queryClient, { mutationKey: keyFor(v) }) as Mutation<
    unknown,
    unknown,
    TaskMutationVars,
    unknown
  >;
  return mutation.execute(v).catch(() => undefined); // failures are reported via onError
}

/** Run a focus mutation (optimistic, queued in FOCUS_SCOPE, retried) from anywhere. */
export function runFocus(v: FocusVars): Promise<unknown> {
  const mutation = queryClient
    .getMutationCache()
    .build(queryClient, { mutationKey: focusKeyFor(v) }) as Mutation<
    unknown,
    unknown,
    FocusVars,
    unknown
  >;
  return mutation.execute(v).catch(() => undefined);
}

/**
 * IndexedDB persister (instant boot + offline queue). In-flight mutations are
 * saved as paused so they resume after a reload; every task mutation is
 * idempotent server-side, so replaying one is safe (NFR-REL-01).
 */
export const persister = createAsyncStoragePersister({
  storage: {
    getItem: async (k: string) => (await get<string>(k)) ?? null,
    setItem: (k: string, v: string) => set(k, v),
    removeItem: (k: string) => del(k),
  },
  key: IDB_KEY,
  throttleTime: 500,
  serialize: (client: PersistedClient) => {
    for (const m of client.clientState.mutations) {
      if (m.state.status === 'pending') m.state = { ...m.state, isPaused: true };
    }
    return JSON.stringify(client);
  },
});

export const APP_VERSION = '1';

export const persistOptions = {
  persister,
  maxAge: CACHE_MAX_AGE,
  buster: APP_VERSION,
  dehydrateOptions: {
    // Only replayable mutations (registered defaults) — never e.g. a login in flight.
    shouldDehydrateMutation: (m: Mutation) =>
      m.state.status === 'pending' &&
      ['tasks', 'me', 'focus'].includes(String(m.options.mutationKey?.[0])),
  },
};

/** Wipe every trace of the session: memory cache, queued mutations, IndexedDB (AUTH-03 AC1). */
export async function clearAllClientState() {
  queryClient.getMutationCache().clear();
  queryClient.clear();
  await persister.removeClient();
  await del(IDB_KEY).catch(() => undefined);
}
