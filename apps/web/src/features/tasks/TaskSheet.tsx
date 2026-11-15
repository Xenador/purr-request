import { useEffect, useRef, useState, type ReactNode } from 'react';
import { CalendarDays, Lock, Plus, Trash2, X } from 'lucide-react';
import {
  CHECKLIST_MAX,
  MAX_TAGS,
  NOTES_MAX,
  PRIORITIES,
  STATUSES,
  TagSchema,
  TitleSchema,
  type Task,
} from '@purr/shared';
import { Modal } from '../../components/ui/Modal';
import { addDays } from 'date-fns';
import { toDateKey } from '../../lib/dates';
import { newId } from '../../lib/ids';
import { Markdown } from '../../lib/markdown';
import { useUiStore } from '../../stores/uiStore';
import { useMe, usePartner } from '../auth/session';
import { deleteTask, toggleComplete, updateTask } from './actions';
import type { LocalTask } from './cache';
import { useMineTasks, usePartnerTasks } from './hooks';
import { useMotionPrefs } from '../../motion/useMotionPrefs';
import { RunningCatIcon } from '../../components/ui/icons';

const isMobile = () => window.matchMedia('(max-width: 767px)').matches;

/** Detail sheet: notes, status, priority, tags, due date, checklist (TASK-03 AC2). */
export function TaskSheet() {
  const openId = useUiStore((s) => s.openTaskId);
  const close = () => useUiStore.getState().openTask(null);
  const mine = useMineTasks();
  const theirs = usePartnerTasks();
  const me = useMe();
  const partner = usePartner();
  const own = mine?.find((t) => t.id === openId);
  const other = own ? undefined : theirs?.find((t) => t.id === openId);
  const task = own ?? other;
  const readOnly = !own;

  // If the task disappears (deleted elsewhere), close.
  useEffect(() => {
    if (openId && mine && !task) close();
  }, [openId, mine, task]);

  return (
    <Modal
      open={Boolean(openId && task)}
      onClose={close}
      label={task ? `task: ${task.title}` : 'task'}
      kind={isMobile() ? 'bottom' : 'side'}
      themeId={readOnly ? partner?.themeId : me?.themeId}
      className="flex max-h-[88vh] w-full flex-col overflow-hidden rounded-t-[var(--radius-card)] md:h-full md:max-h-none md:w-[440px] md:rounded-card"
    >
      {task &&
        (readOnly ? (
          <ReadOnlyBody task={task} owner={partner?.displayName ?? 'partner'} />
        ) : (
          <EditBody task={task as LocalTask} />
        ))}
    </Modal>
  );
}

function Header({ children, onClose }: { children: ReactNode; onClose: () => void }) {
  return (
    <div className="flex items-center justify-between border-b border-glass-border px-4 py-2">
      <div className="font-mono text-[12px] text-muted">{children}</div>
      <button
        type="button"
        onClick={onClose}
        aria-label="close"
        className="press flex h-11 w-11 items-center justify-center rounded-full text-muted hover:text-text"
      >
        <X size={18} aria-hidden="true" />
      </button>
    </div>
  );
}

function Field({ label, children, id }: { label: string; children: ReactNode; id?: string }) {
  return (
    <div className="flex flex-col gap-1.5">
      <span className="section-label" id={id}>
        {label}
      </span>
      {children}
    </div>
  );
}

function Segmented<T extends string>({
  value,
  options,
  onChange,
  labelledBy,
  render,
}: {
  value: T;
  options: readonly T[];
  onChange: (v: T) => void;
  labelledBy: string;
  render?: (v: T) => ReactNode;
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o}
          type="button"
          role="radio"
          aria-checked={value === o}
          onClick={() => onChange(o)}
          className={`chip press min-h-9 px-3 ${value === o ? 'bg-accent font-semibold text-on-accent' : 'text-text hover:bg-hover'}`}
        >
          {render ? render(o) : o}
        </button>
      ))}
    </div>
  );
}

function EditBody({ task }: { task: LocalTask }) {
  const close = () => useUiStore.getState().openTask(null);
  const { reduced } = useMotionPrefs();
  const [title, setTitle] = useState(task.title);
  const [notes, setNotes] = useState(task.notes);
  const [tagDraft, setTagDraft] = useState('');
  const [tagError, setTagError] = useState('');
  const [item, setItem] = useState('');
  const [preview, setPreview] = useState(false);
  const notesFocused = useRef(false);
  const titleFocused = useRef(false);

  // Follow server/rollback changes unless the user is typing in that field.
  useEffect(() => {
    if (!titleFocused.current) setTitle(task.title);
  }, [task.title]);
  useEffect(() => {
    if (!notesFocused.current) setNotes(task.notes);
  }, [task.notes]);

  // Notes save optimistically, debounced 400 ms (TASK-03 AC2).
  const latestNotes = useRef(notes);
  latestNotes.current = notes;
  useEffect(() => {
    if (notes === task.notes) return;
    const t = setTimeout(() => updateTask(task.id, { notes }), 400);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [notes]);
  // Flush on close.
  useEffect(
    () => () => {
      if (latestNotes.current !== task.notes) updateTask(task.id, { notes: latestNotes.current });
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [],
  );

  const saveTitle = () => {
    titleFocused.current = false;
    const p = TitleSchema.safeParse(title);
    if (!p.success) return setTitle(task.title);
    if (p.data !== task.title) updateTask(task.id, { title: p.data });
  };

  const addTag = () => {
    const p = TagSchema.safeParse(tagDraft.replace(/^#/, ''));
    if (!p.success) return setTagError(p.error.issues[0]?.message ?? 'invalid tag');
    if (task.tags.includes(p.data)) return setTagDraft('');
    if (task.tags.length >= MAX_TAGS) return setTagError(`at most ${MAX_TAGS} tags`);
    updateTask(task.id, { tags: [...task.tags, p.data] });
    setTagDraft('');
    setTagError('');
  };

  const addItem = () => {
    const text = item.trim();
    if (!text || task.checklist.length >= CHECKLIST_MAX) return;
    updateTask(task.id, { checklist: [...task.checklist, { id: newId(), text, done: false }] });
    setItem('');
  };

  const today = toDateKey(new Date());
  const tomorrow = toDateKey(addDays(new Date(), 1));

  return (
    <>
      <Header onClose={close}>
        {task._pending ? '↑ unpushed' : '✓ synced'} · {task.id.slice(-6)}
      </Header>
      <div className="scroll-area flex flex-1 flex-col gap-5 px-4 py-4">
        <input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          onFocus={() => (titleFocused.current = true)}
          onBlur={saveTitle}
          onKeyDown={(e) => e.key === 'Enter' && e.currentTarget.blur()}
          aria-label="title"
          maxLength={200}
          className="term-input w-full rounded bg-transparent font-display text-[22px] leading-7 font-semibold outline-none focus-visible:bg-chip"
        />

        <Field label="status" id="f-status">
          <Segmented
            labelledBy="f-status"
            value={task.status}
            options={STATUSES}
            onChange={(s) =>
              s === 'done' || task.status === 'done'
                ? s !== task.status && toggleComplete(task, { reduced })
                : updateTask(task.id, { status: s })
            }
          />
        </Field>

        <Field label="priority" id="f-priority">
          <Segmented
            labelledBy="f-priority"
            value={task.priority}
            options={PRIORITIES}
            onChange={(p) => updateTask(task.id, { priority: p })}
            render={(p) =>
              p === 'zoomies' ? (
                <>
                  <RunningCatIcon size={12} /> zoomies
                </>
              ) : (
                p
              )
            }
          />
        </Field>

        <Field label="due" id="f-due">
          <div className="flex flex-wrap items-center gap-1.5">
            <label className="chip min-h-9 px-3">
              <CalendarDays size={12} aria-hidden="true" />
              <input
                type="date"
                value={task.dueAt ?? ''}
                onChange={(e) => updateTask(task.id, { dueAt: e.target.value || null })}
                aria-labelledby="f-due"
                className="bg-transparent font-mono text-[12px] text-text outline-none [color-scheme:inherit]"
              />
            </label>
            <button
              type="button"
              className="chip press min-h-9 px-3 hover:bg-hover"
              onClick={() => updateTask(task.id, { dueAt: today })}
            >
              @today
            </button>
            <button
              type="button"
              className="chip press min-h-9 px-3 hover:bg-hover"
              onClick={() => updateTask(task.id, { dueAt: tomorrow })}
            >
              @tomorrow
            </button>
            {task.dueAt && (
              <button
                type="button"
                className="chip press min-h-9 px-3 text-muted hover:bg-hover"
                onClick={() => updateTask(task.id, { dueAt: null })}
              >
                clear
              </button>
            )}
          </div>
        </Field>

        <Field label={`tags · ${task.tags.length}/${MAX_TAGS}`} id="f-tags">
          <div className="flex flex-wrap items-center gap-1.5">
            {task.tags.map((t) => (
              <button
                key={t}
                type="button"
                onClick={() => updateTask(task.id, { tags: task.tags.filter((x) => x !== t) })}
                className="chip chip-tag press min-h-9 px-3 text-accent-2 hover:bg-hover"
                aria-label={`remove tag ${t}`}
              >
                #{t} <X size={11} aria-hidden="true" />
              </button>
            ))}
            {task.tags.length < MAX_TAGS && (
              <input
                value={tagDraft}
                onChange={(e) => {
                  setTagDraft(e.target.value);
                  setTagError('');
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ',') {
                    e.preventDefault();
                    addTag();
                  }
                }}
                placeholder="#add-tag"
                aria-label="add tag"
                aria-invalid={Boolean(tagError) || undefined}
                className="chip min-h-9 w-28 bg-transparent px-3 text-accent-2 outline-none placeholder:text-muted/70"
              />
            )}
          </div>
          {tagError && <p className="font-mono text-[12px] text-danger">{tagError}</p>}
        </Field>

        <Field
          label={`checklist · ${task.checklist.filter((c) => c.done).length}/${task.checklist.length}`}
        >
          <ul className="flex flex-col gap-1">
            {task.checklist.map((c) => (
              <li key={c.id} className="group flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={c.done}
                  onChange={() =>
                    updateTask(task.id, {
                      checklist: task.checklist.map((x) =>
                        x.id === c.id ? { ...x, done: !x.done } : x,
                      ),
                    })
                  }
                  aria-label={c.text}
                  className="h-5 w-5 accent-[var(--c-accent)]"
                />
                <span className={`flex-1 text-[15px] ${c.done ? 'text-muted line-through' : ''}`}>
                  {c.text}
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateTask(task.id, { checklist: task.checklist.filter((x) => x.id !== c.id) })
                  }
                  aria-label={`remove ${c.text}`}
                  className="press flex h-9 w-9 items-center justify-center rounded-full text-muted hover:text-danger"
                >
                  <X size={14} aria-hidden="true" />
                </button>
              </li>
            ))}
          </ul>
          {task.checklist.length < CHECKLIST_MAX && (
            <div className="flex items-center gap-2">
              <input
                value={item}
                onChange={(e) => setItem(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && addItem()}
                placeholder="add a step…"
                aria-label="add checklist item"
                maxLength={200}
                className="min-h-9 flex-1 rounded bg-chip px-3 text-[14px] outline-none"
              />
              <button
                type="button"
                onClick={addItem}
                aria-label="add step"
                className="press flex h-9 w-9 items-center justify-center rounded-full bg-chip"
              >
                <Plus size={14} aria-hidden="true" />
              </button>
            </div>
          )}
        </Field>

        <Field label={`notes · ${notes.length}/${NOTES_MAX}`}>
          <div
            className="flex gap-1.5 font-mono text-[12px]"
            role="tablist"
            aria-label="notes mode"
          >
            <button
              type="button"
              role="tab"
              aria-selected={!preview}
              onClick={() => setPreview(false)}
              className={`chip press ${!preview ? 'text-accent' : 'text-muted'}`}
            >
              edit
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={preview}
              onClick={() => setPreview(true)}
              className={`chip press ${preview ? 'text-accent' : 'text-muted'}`}
            >
              preview
            </button>
          </div>
          {preview ? (
            <div className="min-h-32 rounded bg-chip px-3 py-2 text-[15px] leading-6">
              {notes ? (
                <Markdown text={notes} />
              ) : (
                <span className="text-muted">nothing here yet.</span>
              )}
            </div>
          ) : (
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value.slice(0, NOTES_MAX))}
              onFocus={() => (notesFocused.current = true)}
              onBlur={() => (notesFocused.current = false)}
              rows={6}
              placeholder="**bold**, *italic*, `code`, [links](https://…)"
              aria-label="notes"
              className="min-h-32 w-full resize-y rounded bg-chip px-3 py-2 text-[15px] leading-6 outline-none placeholder:text-muted/70"
            />
          )}
        </Field>
      </div>
      <div className="flex items-center justify-between border-t border-glass-border px-4 py-2 font-mono text-[12px] text-muted">
        <span>created {new Date(task.createdAt).toLocaleDateString()}</span>
        <button
          type="button"
          onClick={() => deleteTask(task)}
          className="press flex min-h-11 items-center gap-1.5 rounded px-2 text-danger hover:bg-hover"
        >
          <Trash2 size={14} aria-hidden="true" /> delete
        </button>
      </div>
    </>
  );
}

function ReadOnlyBody({ task, owner }: { task: Task; owner: string }) {
  const close = () => useUiStore.getState().openTask(null);
  return (
    <>
      <Header onClose={close}>
        <span className="flex items-center gap-1.5">
          <Lock size={12} aria-hidden="true" className="text-accent" /> read-only · {owner}&apos;s
          task
        </span>
      </Header>
      <div className="scroll-area flex flex-1 flex-col gap-4 px-4 py-4">
        <h2 className="font-display text-[22px] leading-7 font-semibold">{task.title}</h2>
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 font-mono text-[13px]">
          <dt className="text-muted">status</dt>
          <dd>{task.status}</dd>
          <dt className="text-muted">priority</dt>
          <dd>{task.priority}</dd>
          {task.dueAt && (
            <>
              <dt className="text-muted">due</dt>
              <dd>{task.dueAt}</dd>
            </>
          )}
          {task.tags.length > 0 && (
            <>
              <dt className="text-muted">tags</dt>
              <dd className="text-accent-2">{task.tags.map((t) => `#${t}`).join(' ')}</dd>
            </>
          )}
        </dl>
        {task.checklist.length > 0 && (
          <ul className="flex flex-col gap-1 text-[15px]" aria-label="checklist">
            {task.checklist.map((c) => (
              <li key={c.id} className={c.done ? 'text-muted line-through' : ''}>
                {c.done ? '[x]' : '[ ]'} {c.text}
              </li>
            ))}
          </ul>
        )}
        {task.notes && (
          <div className="rounded bg-chip px-3 py-2 text-[15px] leading-6">
            <Markdown text={task.notes} />
          </div>
        )}
      </div>
    </>
  );
}
