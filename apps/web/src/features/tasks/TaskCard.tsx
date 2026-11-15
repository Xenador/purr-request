import { memo, useEffect, useRef, useState, type CSSProperties, type KeyboardEvent } from 'react';
import { AnimatePresence, m, useIsPresent, type PanInfo } from 'motion/react';
import { useSortable } from '@dnd-kit/sortable';
import { CSS } from '@dnd-kit/utilities';
import { AlertTriangle, ArrowUp, Trash2 } from 'lucide-react';
import { TitleSchema, type Task, type ThemeId } from '@purr/shared';
import { PawGripIcon, PawIcon } from '../../components/ui/icons';
import { layoutTransition, pick, popTag, swatPaw, taskCard } from '../../motion/variants';
import { staggerDelay } from '../../motion/tokens';
import { useUiStore } from '../../stores/uiStore';
import { randomCompletion } from '../theme/copy';
import { deleteTask, moveTask, toggleComplete, updateTask } from './actions';
import type { LocalTask } from './cache';
import { PawCheckbox } from './PawCheckbox';
import { TaskMeta } from './TaskMeta';

interface Props {
  task: LocalTask | Task;
  theme: ThemeId;
  index: number;
  readOnly?: boolean;
  reduced: boolean;
  sortable?: boolean;
  /** Any drag in progress → disable layout animations (dnd-kit owns transforms). */
  dragging?: boolean;
  touch?: boolean;
}

const SWIPE = 96;

export const TaskCard = memo(function TaskCard({
  task,
  theme,
  index,
  readOnly = false,
  reduced,
  sortable = false,
  dragging = false,
  touch = false,
}: Props) {
  const isPresent = useIsPresent();
  const focused = useUiStore((s) => s.focusedId === task.id);
  const flashFailed = useUiStore((s) => s.failedFlash[task.id]);
  const flashPartner = useUiStore((s) => s.partnerFlash[task.id]);
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(task.title);
  const [editError, setEditError] = useState(0);
  const [tag, setTag] = useState<string | null>(null);
  const rootRef = useRef<HTMLLIElement | null>(null);
  const editRef = useRef<HTMLInputElement>(null);
  const pending = '_pending' in task && task._pending;
  const done = task.status === 'done';
  const lastDone = useRef(done);

  const sort = useSortable({ id: task.id, disabled: !sortable || readOnly });
  const cardRef = useRef<HTMLDivElement>(null);

  // Save failed: shake 3 × 6 px + red border flash (reduced: flash only). Uses the
  // independent `translate` property so it never fights Motion's transform.
  useEffect(() => {
    const el = cardRef.current;
    if (!flashFailed || !el?.animate) return;
    el.animate([{ boxShadow: '0 0 0 2px var(--c-danger)' }, { boxShadow: 'var(--shadow-card)' }], {
      duration: 200,
    });
    if (!reduced) {
      el.animate(
        { translate: ['0', '-6px 0', '6px 0', '-6px 0', '6px 0', '-6px 0', '0'] },
        { duration: 300, easing: 'ease-in-out' },
      );
    }
  }, [flashFailed, reduced]);

  // Partner live update: brief glow in the partner's accent (PART-02).
  useEffect(() => {
    const el = cardRef.current;
    if (!flashPartner || !el?.animate) return;
    el.animate(
      [
        { boxShadow: '0 0 0 1px var(--c-accent-ui), var(--c-glow)' },
        { boxShadow: 'var(--shadow-card)' },
      ],
      { duration: reduced ? 600 : 1600, easing: 'cubic-bezier(0.2, 0, 0, 1)' },
    );
  }, [flashPartner, reduced]);

  // Completion copy tag on the card for 1.2 s (design.md §7.3).
  useEffect(() => {
    if (done && !lastDone.current && !readOnly) {
      setTag(randomCompletion(theme));
      const t = setTimeout(() => setTag(null), 1200);
      lastDone.current = done;
      return () => clearTimeout(t);
    }
    lastDone.current = done;
  }, [done, readOnly, theme]);

  // Roving focus (j/k): move DOM focus when this card becomes the focused one.
  useEffect(() => {
    if (focused && rootRef.current && !rootRef.current.contains(document.activeElement)) {
      rootRef.current.focus({ preventScroll: false });
    }
  }, [focused]);

  useEffect(() => {
    if (editing) editRef.current?.select();
  }, [editing]);

  const startEdit = () => {
    if (readOnly) return;
    setDraft(task.title);
    setEditing(true);
  };
  const saveEdit = () => {
    const parsed = TitleSchema.safeParse(draft);
    if (!parsed.success) {
      setEditError((n) => n + 1);
      return;
    }
    setEditing(false);
    if (parsed.data !== task.title) updateTask(task.id, { title: parsed.data });
  };

  const onKeyDown = (e: KeyboardEvent<HTMLLIElement>) => {
    if (e.target !== e.currentTarget) return;
    const ui = useUiStore.getState();
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      ui.openTask(task.id);
    } else if (readOnly) {
      return;
    } else if (e.key === 'x') {
      e.preventDefault();
      toggleComplete(task as LocalTask, { reduced });
    } else if (e.key === 'e') {
      e.preventDefault();
      startEdit();
    } else if (e.key === 'Delete' || e.key === 'Backspace') {
      e.preventDefault();
      deleteTask(task as LocalTask);
    } else if (e.altKey && (e.key === 'ArrowUp' || e.key === 'ArrowDown') && !done) {
      e.preventDefault();
      moveTask(task.id, e.key === 'ArrowUp' ? -1 : 1);
    }
  };

  const onSwipeEnd = (_: unknown, info: PanInfo) => {
    if (info.offset.x > SWIPE) toggleComplete(task as LocalTask, { reduced });
    else if (info.offset.x < -SWIPE) deleteTask(task as LocalTask);
  };
  const crossed = useRef(0);
  const onSwipe = (_: unknown, info: PanInfo) => {
    const side = info.offset.x > SWIPE ? 1 : info.offset.x < -SWIPE ? -1 : 0;
    if (side !== crossed.current) {
      crossed.current = side;
      if (side !== 0) navigator.vibrate?.(10);
    }
  };

  const sortStyle: CSSProperties | undefined =
    sortable && sort.transform
      ? {
          transform: CSS.Transform.toString(sort.transform),
          transition: sort.transition,
          zIndex: sort.isDragging ? 5 : undefined,
          position: 'relative',
        }
      : undefined;

  const interactive = !readOnly;
  const swipeable = touch && interactive && !editing && !reduced;

  return (
    <li
      ref={(el) => {
        sort.setNodeRef(el);
        rootRef.current = el;
      }}
      style={sortStyle}
      data-task-id={task.id}
      tabIndex={0}
      onKeyDown={onKeyDown}
      onFocus={(e) => {
        if (e.target === e.currentTarget) useUiStore.getState().setFocused(task.id);
      }}
      aria-label={`${task.title}${done ? ', done' : ''}${readOnly ? ', read-only' : ''}`}
      className="list-none rounded-card outline-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent-ui"
    >
      <m.div
        layout={dragging ? false : 'position'}
        transition={layoutTransition(reduced)}
        custom={{ delay: staggerDelay(index), swat: true }}
        variants={pick(taskCard, reduced)}
        initial="initial"
        animate="animate"
        exit="exit"
        drag={swipeable ? 'x' : false}
        dragConstraints={{ left: 0, right: 0 }}
        dragElastic={0.45}
        dragSnapToOrigin
        {...(swipeable ? { onDrag: onSwipe, onDragEnd: onSwipeEnd } : {})}
        data-interactive={interactive}
        ref={cardRef}
        className={`task-card glass group flex items-start gap-1 py-1.5 pr-2 pl-1 ${done ? 'opacity-60' : ''} ${
          sort.isDragging && !reduced ? 'rotate-2 scale-[1.02] shadow-(--shadow-lift)' : ''
        }`}
        onClick={() => !editing && useUiStore.getState().openTask(task.id)}
      >
        {interactive && (
          <span className="cat-ears" aria-hidden="true">
            <span />
            <span />
          </span>
        )}
        {sortable && interactive && !touch && (
          <button
            type="button"
            className="mt-2.5 -mr-1 hidden h-6 w-4 cursor-grab touch-none items-center justify-center text-muted opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100 md:flex"
            aria-label={`reorder ${task.title} (or Alt+arrow keys)`}
            onClick={(e) => e.stopPropagation()}
            {...sort.attributes}
            {...sort.listeners}
            tabIndex={-1}
          >
            <PawGripIcon size={14} />
          </button>
        )}
        <PawCheckbox
          checked={done}
          theme={theme}
          readOnly={readOnly}
          reduced={reduced}
          label={`${done ? 'reopen' : 'complete'} ${task.title}`}
          onToggle={(origin) => toggleComplete(task as LocalTask, { reduced, origin })}
        />
        <div className="min-w-0 flex-1 py-2">
          {editing ? (
            <input
              ref={editRef}
              key={editError}
              value={draft}
              aria-label="edit title"
              maxLength={200}
              onChange={(e) => setDraft(e.target.value)}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={(e) => {
                e.stopPropagation();
                if (e.key === 'Enter') saveEdit();
                if (e.key === 'Escape') {
                  setEditing(false);
                  setDraft(task.title);
                  rootRef.current?.focus();
                }
              }}
              onBlur={saveEdit}
              className={`term-input w-full rounded bg-chip px-1 text-[16px] leading-6 font-medium outline-none ${editError ? 'shake' : ''}`}
            />
          ) : (
            <p
              className={`strike text-[16px] leading-6 font-medium break-words ${interactive ? 'cursor-text' : ''}`}
              data-on={done}
              onDoubleClick={(e) => {
                e.stopPropagation();
                startEdit();
              }}
              onClick={(e) => {
                if (touch && interactive) {
                  e.stopPropagation();
                  startEdit();
                }
              }}
            >
              {task.title}
            </p>
          )}
          <TaskMeta task={task} />
        </div>
        <div className="flex shrink-0 items-center gap-1 self-center">
          {pending && (
            <span
              className="pending-dot font-mono text-[13px] text-muted"
              title="unpushed — syncing"
              aria-label="not synced yet"
            >
              <ArrowUp size={14} aria-hidden="true" />
            </span>
          )}
          {flashFailed && !pending && (
            <span
              className="text-danger"
              title="couldn't push — use Retry in the toast"
              aria-label="sync failed"
            >
              <AlertTriangle size={14} aria-hidden="true" />
            </span>
          )}
          {interactive && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                deleteTask(task as LocalTask);
              }}
              aria-label={`delete ${task.title}`}
              className="press flex h-11 w-11 items-center justify-center rounded-full text-muted opacity-100 transition-opacity hover:text-danger focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100 md:group-focus-within:opacity-100"
            >
              <Trash2 size={16} aria-hidden="true" />
            </button>
          )}
        </div>

        <AnimatePresence>
          {tag && (
            <m.span
              key="tag"
              variants={pick(popTag, reduced)}
              initial="initial"
              animate="animate"
              exit="exit"
              className="chip pointer-events-none absolute -top-3 right-4 bg-accent font-semibold text-on-accent"
              aria-hidden="true"
            >
              {tag}
            </m.span>
          )}
        </AnimatePresence>

        {/* Paw swat on delete: slides in from the right edge while the card flies off. */}
        {!isPresent && !reduced && (
          <m.span
            variants={swatPaw.full}
            initial="initial"
            animate="animate"
            className="pointer-events-none absolute top-1/2 -right-2 -translate-y-1/2 text-paw"
            aria-hidden="true"
          >
            <PawIcon size={34} style={{ transform: 'rotate(-90deg)' }} />
          </m.span>
        )}
      </m.div>
    </li>
  );
});
