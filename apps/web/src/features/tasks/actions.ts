import { createElement } from 'react';
import { toast } from 'sonner';
import type { TaskPatch } from '@purr/shared';
import { queryClient, runTask } from '../../app/queryClient';
import { newId } from '../../lib/ids';
import { compareOrder, keyBefore, keyForMove } from '../../lib/order';
import { announce } from '../../stores/announceStore';
import { useUiStore } from '../../stores/uiStore';
import { durMs } from '../../motion/tokens';
import { mascotEmit } from '../mascot/mascotStore';
import { playSound } from '../theme/sound';
import { getMine, type LocalTask } from './cache';
import { celebrateBurst, pawBurst } from './particles';
import { UndoToast } from './UndoToast';
import type { ParsedQuickAdd } from './../../lib/quick-add';

const todoSorted = () =>
  getMine(queryClient)
    .filter((t) => t.status !== 'done')
    .sort(compareOrder);

/** TASK-01: appears at the top on the next frame; the request follows. */
export function createTask(parsed: Pick<ParsedQuickAdd, 'title' | 'tags' | 'priority' | 'dueAt'>) {
  const first = todoSorted()[0];
  const id = newId();
  void runTask({
    kind: 'create',
    input: {
      id,
      title: parsed.title,
      order: keyBefore(first?.order),
      ...(parsed.tags.length ? { tags: parsed.tags } : {}),
      ...(parsed.priority ? { priority: parsed.priority } : {}),
      ...(parsed.dueAt ? { dueAt: parsed.dueAt } : {}),
    },
  });
  mascotEmit('created');
  announce('task added');
  return id;
}

export function updateTask(id: string, patch: TaskPatch) {
  void runTask({ kind: 'update', id, patch });
}

interface CompleteOpts {
  reduced: boolean;
  /** Screen position of the checkbox, for the paw burst. */
  origin?: { x: number; y: number } | undefined;
}

/** TASK-04: done instantly; the card lingers for the celebration, then glides to Done. */
export function toggleComplete(task: LocalTask, opts: CompleteOpts) {
  if (task.status === 'done') {
    void runTask({ kind: 'update', id: task.id, patch: { status: 'todo' } });
    announce('task reopened');
    return;
  }
  const openBefore = todoSorted().length;
  const ui = useUiStore.getState();
  if (!opts.reduced) ui.linger(task.id, durMs.completeLinger);
  void runTask({ kind: 'update', id: task.id, patch: { status: 'done' } });
  announce('task completed');
  playSound('complete');
  if (!opts.reduced && opts.origin) void pawBurst(opts.origin.x, opts.origin.y);

  if (openBefore === 1) {
    // TASK-04 AC3: the last open task → "all clear", once.
    setTimeout(
      () => {
        mascotEmit('allClear');
        if (!opts.reduced) void celebrateBurst();
        toast('inbox zero. nap time. 🐾', { id: 'all-clear', duration: 3000 });
      },
      opts.reduced ? 0 : durMs.completeLinger,
    );
  } else {
    mascotEmit('completed');
  }
}

/** TASK-05: instant removal (paw swat) + Undo toast for 5 s. */
export function deleteTask(task: LocalTask) {
  void runTask({ kind: 'delete', id: task.id });
  mascotEmit('deleted');
  playSound('delete');
  announce('task deleted, undo available');
  const ui = useUiStore.getState();
  if (ui.openTaskId === task.id) ui.openTask(null);
  toast.custom(
    (t) =>
      createElement(UndoToast, {
        toastId: t,
        title: task.title,
        onUndo: () => {
          toast.dismiss(t);
          restoreTask(task);
        },
      }),
    { id: `undo-${task.id}`, duration: 5000 },
  );
}

export function restoreTask(task: LocalTask) {
  // Same order key → it drops back into the same slot (TASK-05 AC2).
  void runTask({ kind: 'restore', id: task.id, task });
  announce('task restored');
}

/** TASK-06: one request, only `order` changes. */
export function moveTask(id: string, delta: -1 | 1) {
  const list = todoSorted();
  const from = list.findIndex((t) => t.id === id);
  const to = from + delta;
  if (from === -1 || to < 0 || to >= list.length) return;
  const order = keyForMove(list, from, to);
  void runTask({ kind: 'update', id, patch: { order } });
  announce(`moved to position ${to + 1} of ${list.length}`);
}

export function moveTaskTo(id: string, toIndex: number) {
  const list = todoSorted();
  const from = list.findIndex((t) => t.id === id);
  if (from === -1 || from === toIndex) return;
  const order = keyForMove(list, from, toIndex);
  void runTask({ kind: 'update', id, patch: { order } });
  announce(`moved to position ${toIndex + 1} of ${list.length}`);
}
