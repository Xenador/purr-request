import type { QueryClient } from '@tanstack/react-query';
import type { Task, TaskCreate, TaskPatch } from '@purr/shared';
import { qk } from '../../app/queryKeys';

/** A task in the client cache. `_pending` drives the "↑ unpushed" marker. */
export type LocalTask = Task & { _pending?: true };

export type TaskMutationVars =
  | { kind: 'create'; input: TaskCreate }
  | { kind: 'update'; id: string; patch: TaskPatch }
  | { kind: 'delete'; id: string }
  | { kind: 'restore'; id: string; task: LocalTask };

export const varsId = (v: TaskMutationVars) => (v.kind === 'create' ? v.input.id : v.id);

/** Build the optimistic entity for a create. The id is final (no temp-id swap). */
export function toLocalTask(input: TaskCreate, ownerId: string, now = new Date()): LocalTask {
  const iso = now.toISOString();
  const status = input.status ?? 'todo';
  return {
    id: input.id,
    ownerId,
    title: input.title.trim(),
    notes: input.notes ?? '',
    status,
    priority: input.priority ?? 'normal',
    tags: input.tags ?? [],
    dueAt: input.dueAt ?? null,
    order: input.order,
    checklist: input.checklist ?? [],
    completedAt: status === 'done' ? iso : null,
    deletedAt: null,
    createdAt: iso,
    updatedAt: iso,
    _pending: true,
  };
}

export function applyPatch(task: LocalTask, patch: TaskPatch, now = new Date()): LocalTask {
  const { baseUpdatedAt: _b, ...fields } = patch;
  const next: LocalTask = { ...task, updatedAt: now.toISOString(), _pending: true };
  for (const [k, v] of Object.entries(fields)) {
    if (v !== undefined) (next as Record<string, unknown>)[k] = v;
  }
  if (fields.status) {
    next.completedAt = fields.status === 'done' ? (task.completedAt ?? now.toISOString()) : null;
  }
  return next;
}

export const getMine = (qc: QueryClient) => qc.getQueryData<LocalTask[]>(qk.mine) ?? [];

export function setMine(qc: QueryClient, fn: (old: LocalTask[]) => LocalTask[]) {
  qc.setQueryData<LocalTask[]>(qk.mine, (old) => fn(old ?? []));
}

export function upsertById<T extends { id: string }>(list: T[], item: T, atTop = false): T[] {
  const i = list.findIndex((t) => t.id === item.id);
  if (i === -1) return atTop ? [item, ...list] : [...list, item];
  const next = list.slice();
  next[i] = item;
  return next;
}

export const removeById = <T extends { id: string }>(list: T[], id: string): T[] =>
  list.filter((t) => t.id !== id);

/** Ids with an own-task mutation still pending (in flight or paused/offline), by kind. */
export function pendingTaskIds(
  qc: QueryClient,
  exclude?: unknown,
): Map<string, Set<TaskMutationVars['kind']>> {
  const out = new Map<string, Set<TaskMutationVars['kind']>>();
  for (const m of qc.getMutationCache().getAll()) {
    if (m === exclude || m.state.status !== 'pending' || m.options.mutationKey?.[0] !== 'tasks')
      continue;
    const v = m.state.variables as TaskMutationVars | undefined;
    if (!v) continue;
    const id = varsId(v);
    const set = out.get(id) ?? new Set();
    set.add(v.kind);
    out.set(id, set);
  }
  return out;
}

/**
 * Merge a server list into the local one without clobbering optimistic state:
 * entities with pending mutations keep their local version; pending deletes stay
 * hidden. Everything else follows the server.
 */
export function mergeServerTasks(qc: QueryClient, server: Task[]): LocalTask[] {
  const local = new Map(getMine(qc).map((t) => [t.id, t]));
  const pending = pendingTaskIds(qc);
  const out: LocalTask[] = [];
  const seen = new Set<string>();
  for (const s of server) {
    seen.add(s.id);
    const kinds = pending.get(s.id);
    if (!kinds) {
      out.push(s);
      continue;
    }
    if (kinds.has('delete') && !kinds.has('restore')) continue;
    out.push(local.get(s.id) ?? s);
  }
  // Optimistic creates/restores the server hasn't seen yet.
  for (const [id, kinds] of pending) {
    if (seen.has(id)) continue;
    const l = local.get(id);
    if (l && (kinds.has('create') || kinds.has('restore') || kinds.has('update'))) out.push(l);
  }
  return out;
}
