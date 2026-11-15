import { ApiError } from '../../lib/api';
import { announce } from '../../stores/announceStore';
import { useUiStore } from '../../stores/uiStore';
import { mascotEmit } from '../mascot/mascotStore';
import { playSound } from '../theme/sound';
import type { LocalTask, TaskMutationVars } from './cache';

/** Called once a task mutation has exhausted its retries and been rolled back. */
export function reportTaskFailure(v: TaskMutationVars, prev: LocalTask | undefined, err: unknown) {
  const title =
    v.kind === 'create'
      ? v.input.title
      : v.kind === 'restore'
        ? v.task.title
        : (prev?.title ?? 'task');
  const id = v.kind === 'create' ? v.input.id : v.id;
  const permanent = err instanceof ApiError && !err.retryable;

  mascotEmit('error');
  playSound('error');
  useUiStore.getState().flashFailed(id);
  announce('sync failed');

  const message = permanent
    ? err.status === 404
      ? `'${title}' no longer exists.`
      : `couldn't save '${title}': ${err.message}`
    : `couldn't push '${title}'. retry?`;

  // sonner is loaded on demand: this module is reachable from the login bundle via the query client.
  void import('sonner').then(({ toast }) =>
    toast.error(message, {
      id: `fail-${id}`,
      duration: 8000,
      ...(permanent
        ? {}
        : {
            action: {
              label: 'Retry',
              onClick: () => {
                void import('../../app/queryClient').then(({ runTask }) => runTask(v));
              },
            },
          }),
    }),
  );
}
