import { useState, type ReactNode } from 'react';
import { AnimatePresence, m } from 'motion/react';
import {
  DndContext,
  PointerSensor,
  closestCenter,
  useSensor,
  useSensors,
  type DragEndEvent,
} from '@dnd-kit/core';
import { SortableContext, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { ChevronDown } from 'lucide-react';
import type { Task, ThemeId } from '@purr/shared';
import { useMotionPrefs } from '../../motion/useMotionPrefs';
import { layoutTransition } from '../../motion/variants';
import { moveTaskTo } from './actions';
import { TaskCard } from './TaskCard';

interface Props<T extends Task> {
  todo: T[];
  done: T[];
  theme: ThemeId;
  readOnly?: boolean;
  /** Show the To-Do section (false in the Done view). */
  showTodo?: boolean;
  /** Whether Done starts collapsed (Mine view) — always shown in the Done view. */
  doneCollapsible?: boolean;
  sortable?: boolean;
  emptyTodo?: ReactNode;
  emptyDone?: ReactNode;
  label: string;
}

const isTouch = () =>
  typeof window !== 'undefined' && window.matchMedia('(pointer: coarse)').matches;

/**
 * One list for both sections so a completed card *glides* from To-Do into Done
 * (layout animation) instead of remounting (design.md §7.3).
 */
export function TaskList<T extends Task>({
  todo,
  done,
  theme,
  readOnly = false,
  showTodo = true,
  doneCollapsible = false,
  sortable = false,
  emptyTodo,
  emptyDone,
  label,
}: Props<T>) {
  const { reduced } = useMotionPrefs();
  const [dragging, setDragging] = useState(false);
  const [doneOpen, setDoneOpen] = useState(true);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 6 } }));
  const touch = isTouch();

  const onDragEnd = (e: DragEndEvent) => {
    setDragging(false);
    if (!e.over || e.active.id === e.over.id) return;
    const to = todo.findIndex((t) => t.id === e.over!.id);
    if (to !== -1) moveTaskTo(String(e.active.id), to);
  };

  const showDoneItems = !doneCollapsible || doneOpen;

  const list = (
    <ul className="flex flex-col gap-2 pb-4" aria-label={label}>
      <AnimatePresence initial={true}>
        {showTodo && (
          <m.li
            key="h-todo"
            layout="position"
            transition={layoutTransition(reduced)}
            className="list-none px-1 pt-1"
          >
            <h2 className="section-label">
              to-do <span aria-hidden="true">·</span> {todo.length}
            </h2>
          </m.li>
        )}
        {showTodo &&
          todo.map((t, i) => (
            <TaskCard
              key={t.id}
              task={t}
              theme={theme}
              index={i}
              readOnly={readOnly}
              reduced={reduced}
              sortable={sortable}
              dragging={dragging}
              touch={touch}
            />
          ))}
        {showTodo && todo.length === 0 && emptyTodo}
        {(done.length > 0 || !showTodo) && (
          <m.li
            key="h-done"
            layout="position"
            transition={layoutTransition(reduced)}
            className="list-none px-1 pt-3"
          >
            {doneCollapsible ? (
              <button
                type="button"
                onClick={() => setDoneOpen((o) => !o)}
                aria-expanded={doneOpen}
                className="section-label press flex min-h-11 items-center gap-1 rounded hover:text-text"
              >
                done <span aria-hidden="true">·</span> {done.length}
                <ChevronDown
                  size={14}
                  aria-hidden="true"
                  className={`transition-transform ${doneOpen ? '' : '-rotate-90'}`}
                />
              </button>
            ) : (
              <h2 className="section-label">
                done <span aria-hidden="true">·</span> {done.length}
              </h2>
            )}
          </m.li>
        )}
        {showDoneItems &&
          done.map((t, i) => (
            <TaskCard
              key={t.id}
              task={t}
              theme={theme}
              index={showTodo ? todo.length + i : i}
              readOnly={readOnly}
              reduced={reduced}
              dragging={dragging}
              touch={touch}
            />
          ))}
        {!showTodo && done.length === 0 && emptyDone}
      </AnimatePresence>
    </ul>
  );

  if (!sortable || readOnly) return list;
  return (
    <DndContext
      sensors={sensors}
      collisionDetection={closestCenter}
      onDragStart={() => setDragging(true)}
      onDragCancel={() => setDragging(false)}
      onDragEnd={onDragEnd}
    >
      <SortableContext items={todo.map((t) => t.id)} strategy={verticalListSortingStrategy}>
        {list}
      </SortableContext>
    </DndContext>
  );
}
