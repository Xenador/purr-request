import type { QueryClient } from '@tanstack/react-query';
import type { FocusAction, FocusSession, FocusStart } from '@purr/shared';
import { qk } from '../../app/queryKeys';

/** Variables of every focus mutation. Plain JSON so paused mutations persist to IndexedDB. */
export type FocusVars =
  | { kind: 'start'; input: FocusStart }
  | { kind: 'action'; id: string; action: FocusAction; at: string }
  | { kind: 'target'; targetMin: number };

export const getMyFocus = (qc: QueryClient) => qc.getQueryData<FocusSession[]>(qk.focusMine) ?? [];

export function setMyFocus(qc: QueryClient, fn: (l: FocusSession[]) => FocusSession[]) {
  qc.setQueryData<FocusSession[]>(qk.focusMine, (l = []) => fn(l));
}

/** Insert or replace by id, keeping the list ordered by start time. */
export function upsertSession(list: FocusSession[], s: FocusSession): FocusSession[] {
  const rest = list.filter((x) => x.id !== s.id);
  return [...rest, s].sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

export const removeSession = (list: FocusSession[], id: string) => list.filter((x) => x.id !== id);

/** Session ids with a focus mutation still queued or in flight (optionally excluding one). */
export function pendingFocusIds(qc: QueryClient, except?: unknown): Set<string> {
  const ids = new Set<string>();
  for (const m of qc.getMutationCache().getAll()) {
    if (m === except || m.state.status !== 'pending') continue;
    if (m.options.mutationKey?.[0] !== 'focus') continue;
    const v = m.state.variables as FocusVars | undefined;
    if (v?.kind === 'start') ids.add(v.input.id);
    else if (v?.kind === 'action') ids.add(v.id);
  }
  return ids;
}

/** Bootstrap revalidation must not clobber optimistic sessions that haven't synced yet. */
export function mergeServerFocus(qc: QueryClient, server: FocusSession[]): FocusSession[] {
  const pending = pendingFocusIds(qc);
  if (!pending.size) return server;
  let merged = server.filter((s) => !pending.has(s.id));
  for (const local of getMyFocus(qc)) {
    if (pending.has(local.id)) merged = upsertSession(merged, local);
  }
  return merged;
}
