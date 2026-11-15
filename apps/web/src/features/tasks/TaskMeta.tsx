import { memo } from 'react';
import {
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  CalendarDays,
  Clock,
  ListChecks,
  NotebookText,
} from 'lucide-react';
import type { Task } from '@purr/shared';
import { RunningCatIcon } from '../../components/ui/icons';
import { dueLabel, dueState } from '../../lib/dates';

/** Tags, priority, due cue — always icon + text, never colour alone (design.md §6.3, §10). */
export const TaskMeta = memo(function TaskMeta({ task }: { task: Task }) {
  const due = dueState(task.dueAt);
  const done = task.status === 'done';
  const checklistDone = task.checklist.filter((c) => c.done).length;
  const hasAny =
    task.tags.length ||
    task.priority !== 'normal' ||
    task.dueAt ||
    task.notes ||
    task.checklist.length ||
    task.status === 'doing';
  if (!hasAny) return null;
  return (
    <div className="mt-1 flex flex-wrap items-center gap-1.5">
      {task.status === 'doing' && <span className="chip text-accent">● doing</span>}
      {task.tags.map((t) => (
        <span key={t} className="chip chip-tag text-accent-2">
          #{t}
        </span>
      ))}
      {task.priority === 'high' && (
        <span className="chip text-warn">
          <ArrowUp size={12} aria-hidden="true" />
          high
        </span>
      )}
      {task.priority === 'zoomies' && (
        <span className="chip text-danger">
          <RunningCatIcon size={13} />
          zoomies
        </span>
      )}
      {task.priority === 'low' && (
        <span className="chip text-muted">
          <ArrowDown size={12} aria-hidden="true" />
          low
        </span>
      )}
      {task.dueAt && !done && due === 'overdue' && (
        <span className="chip text-danger">
          <AlertTriangle size={12} aria-hidden="true" />
          overdue · {task.dueAt.slice(5)}
        </span>
      )}
      {task.dueAt && !done && due === 'today' && (
        <span className="chip text-warn">
          <Clock size={12} aria-hidden="true" />
          today
        </span>
      )}
      {task.dueAt && (done || due === 'tomorrow' || due === 'upcoming') && (
        <span className="chip text-muted">
          <CalendarDays size={12} aria-hidden="true" />
          {dueLabel(task.dueAt)}
        </span>
      )}
      {task.checklist.length > 0 && (
        <span
          className="chip text-muted"
          aria-label={`checklist ${checklistDone} of ${task.checklist.length} done`}
        >
          <ListChecks size={12} aria-hidden="true" />
          {checklistDone}/{task.checklist.length}
        </span>
      )}
      {task.notes && (
        <span className="chip text-muted" aria-label="has notes">
          <NotebookText size={12} aria-hidden="true" />
        </span>
      )}
    </div>
  );
});
