import type { QueryClient } from '@tanstack/react-query';
import type { Bootstrap, Task, TaskDeleted } from '@purr/shared';
import { mk, qk, TASK_SCOPE } from '../../app/queryKeys';
import { api, ApiError } from '../../lib/api';
import {
  applyPatch,
  getMine,
  pendingTaskIds,
  removeById,
  setMine,
  toLocalTask,
  upsertById,
  type LocalTask,
  type TaskMutationVars,
} from './cache';
import { reportTaskFailure } from './feedback';

/** Context returned by onMutate, used for surgical rollback (architecture.md §6.2 rule 4). */
interface Ctx {
  prev?: LocalTask | undefined;
}

const retry = (count: number, err: unknown) =>
  count < 3 && (!(err instanceof ApiError) || err.retryable);
const retryDelay = (n: number) => Math.min(1000 * 2 ** n, 8000);

function send(v: TaskMutationVars): Promise<Task | TaskDeleted> {
  switch (v.kind) {
    case 'create':
      return api.post<Task>('/tasks', v.input);
    case 'update':
      return api.patch<Task>(`/tasks/${v.id}`, v.patch);
    case 'delete':
      return api.del<TaskDeleted>(`/tasks/${v.id}`);
    case 'restore':
      return api.post<Task>(`/tasks/${v.id}/restore`);
  }
}

function onMutate(qc: QueryClient, v: TaskMutationVars): Ctx {
  // No cancelQueries needed: ['tasks','mine'] has no fetcher; bootstrap merges around pending ids.
  const id = v.kind === 'create' ? v.input.id : v.id;
  const prev = getMine(qc).find((t) => t.id === id);
  switch (v.kind) {
    case 'create': {
      const me = qc.getQueryData<Pick<Bootstrap, 'me'>>(qk.bootstrap)?.me;
      setMine(qc, (l) => upsertById(l, toLocalTask(v.input, me?.id ?? ''), true));
      break;
    }
    case 'update':
      if (prev) setMine(qc, (l) => upsertById(l, applyPatch(prev, v.patch)));
      break;
    case 'delete':
      setMine(qc, (l) => removeById(l, v.id));
      break;
    case 'restore':
      setMine(qc, (l) => upsertById(l, { ...v.task, deletedAt: null, _pending: true }));
      break;
  }
  return { prev };
}

function onSuccess(qc: QueryClient, data: Task | TaskDeleted, v: TaskMutationVars, self: unknown) {
  const id = v.kind === 'create' ? v.input.id : v.id;
  // Another queued change to the same task? Keep the optimistic version until it lands.
  if (pendingTaskIds(qc, self).has(id)) return;
  if (v.kind === 'delete') return; // already gone locally
  setMine(qc, (l) => upsertById(l, data as Task)); // reconcile one entity; no refetch
}

function rollback(qc: QueryClient, v: TaskMutationVars, ctx: Ctx | undefined) {
  if (!ctx) {
    // Resumed after reload: no snapshot. Ask the server for the truth (silently).
    void qc.invalidateQueries({ queryKey: qk.bootstrap });
    return;
  }
  switch (v.kind) {
    case 'create':
      setMine(qc, (l) => removeById(l, v.input.id));
      break;
    case 'update': {
      const prev = ctx.prev;
      if (!prev) break;
      setMine(qc, (l) => {
        const cur = l.find((t) => t.id === v.id);
        if (!cur) return l;
        // Revert only the fields this mutation changed.
        const reverted: LocalTask = { ...cur };
        for (const k of Object.keys(v.patch) as (keyof typeof v.patch)[]) {
          if (k === 'baseUpdatedAt') continue;
          (reverted as Record<string, unknown>)[k] = prev[k as keyof LocalTask];
        }
        if (v.patch.status) reverted.completedAt = prev.completedAt;
        if (!prev._pending) delete reverted._pending;
        return upsertById(l, reverted);
      });
      break;
    }
    case 'delete':
      if (ctx.prev) {
        const restored = ctx.prev;
        setMine(qc, (l) => upsertById(l, restored));
      }
      break;
    case 'restore':
      setMine(qc, (l) => removeById(l, v.id));
      break;
  }
}

/**
 * Register own-task mutations as defaults so paused/offline mutations can resume
 * after a reload with the same logic (architecture.md §6.2 rule 5).
 */
export function registerTaskMutations(qc: QueryClient) {
  for (const key of [mk.create, mk.update, mk.remove, mk.restore]) {
    qc.setMutationDefaults(key, {
      mutationFn: (v: TaskMutationVars) => send(v),
      onMutate: (v: TaskMutationVars) => onMutate(qc, v),
      onSuccess: (data: Task | TaskDeleted, v: TaskMutationVars) => {
        const self = qc
          .getMutationCache()
          .getAll()
          .find((m) => m.state.variables === v);
        onSuccess(qc, data, v, self);
      },
      onError: (err: unknown, v: TaskMutationVars, ctx: Ctx | undefined) => {
        rollback(qc, v, ctx);
        reportTaskFailure(v, ctx?.prev, err);
      },
      retry,
      retryDelay,
      networkMode: 'offlineFirst',
      scope: TASK_SCOPE,
    });
  }
}

export const keyFor = (v: TaskMutationVars) =>
  v.kind === 'create'
    ? mk.create
    : v.kind === 'update'
      ? mk.update
      : v.kind === 'delete'
        ? mk.remove
        : mk.restore;
