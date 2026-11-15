import { useEffect, useRef } from 'react';
import { useMutationState, useQueryClient } from '@tanstack/react-query';
import { RotateCw } from 'lucide-react';
import type { TaskMutationVars } from '../tasks/cache';
import { useMineTasks } from '../tasks/hooks';

/** Lists unpushed changes with a retry (UX-04 AC1). */
export function SyncPanel({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const tasks = useMineTasks();
  const vars = useMutationState({
    filters: { status: 'pending', mutationKey: ['tasks'] },
    select: (m) => ({ v: m.state.variables as TaskMutationVars, paused: m.state.isPaused }),
  });
  const panel = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: PointerEvent) => {
      if (!panel.current?.contains(e.target as Node)) onClose();
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onClose();
    document.addEventListener('pointerdown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  const titleOf = (v: TaskMutationVars) => {
    if (v.kind === 'create') return v.input.title;
    if (v.kind === 'restore') return v.task.title;
    return tasks?.find((t) => t.id === v.id)?.title ?? 'deleted task';
  };
  const verb = { create: 'add', update: 'edit', delete: 'delete', restore: 'restore' } as const;

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label="unpushed changes"
      className="glass absolute bottom-9 left-0 w-80 rounded-card p-3 text-[12px]"
      style={{ background: 'var(--c-glass-solid)' }}
    >
      {vars.length === 0 ? (
        <p className="text-muted">✓ everything is pushed to main.</p>
      ) : (
        <>
          <p className="mb-2 text-muted">
            {vars.length} unpushed change{vars.length === 1 ? '' : 's'}
          </p>
          <ul className="mb-2 flex max-h-48 flex-col gap-1 overflow-y-auto">
            {vars.map(({ v, paused }, i) => (
              <li key={i} className="flex items-center gap-2 truncate">
                <span className="text-accent">{verb[v.kind]}</span>
                <span className="truncate">{titleOf(v)}</span>
                {paused && <span className="ml-auto text-warn">queued</span>}
              </li>
            ))}
          </ul>
          <button
            type="button"
            onClick={() => void qc.resumePausedMutations()}
            className="press flex min-h-9 items-center gap-1.5 rounded px-2 text-accent hover:bg-hover"
          >
            <RotateCw size={12} aria-hidden="true" /> retry now
          </button>
        </>
      )}
    </div>
  );
}
