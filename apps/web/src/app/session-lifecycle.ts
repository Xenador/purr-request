import { api, setUnauthorizedHandler } from '../lib/api';
import { storage } from '../lib/storage';
import { useUiStore } from '../stores/uiStore';
import { useLoginThemeStore } from '../features/theme/theme';
import { clearAllClientState, queryClient } from './queryClient';

let ending = false;

/** Clear cache, queued mutations, IndexedDB and flags, then show the login screen. */
export async function endSession(opts: { callServer: boolean }) {
  if (ending) return;
  ending = true;
  try {
    if (opts.callServer) await api.post('/auth/logout').catch(() => undefined);
    storage.setAuthedUser(null);
    delete document.documentElement.dataset.authed;
    await clearAllClientState();
    useUiStore.getState().reset();
    useLoginThemeStore.setState({ preview: null });
    const { navigate } = await import('./router');
    navigate('/login', { replace: true, viewTransition: true });
  } finally {
    ending = false;
  }
}

/** Number of own-task changes not yet acknowledged by the server. */
export function pendingCount(): number {
  return queryClient
    .getMutationCache()
    .getAll()
    .filter((m) => m.state.status === 'pending' && m.options.mutationKey?.[0] === 'tasks').length;
}

/** "Push & logout": resume the queue and wait (bounded) for it to drain. */
export async function flushPending(timeoutMs = 10_000): Promise<boolean> {
  void queryClient.resumePausedMutations();
  const start = Date.now();
  while (pendingCount() > 0) {
    if (Date.now() - start > timeoutMs) return false;
    await new Promise((r) => setTimeout(r, 100));
  }
  return true;
}

export function installSessionHandlers() {
  // A 401 during background revalidation → clear everything, back to login (AUTH-02 AC2).
  setUnauthorizedHandler(() => void endSession({ callServer: false }));
}
