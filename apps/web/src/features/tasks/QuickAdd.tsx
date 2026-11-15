import {
  useEffect,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from 'react';
import { CalendarDays } from 'lucide-react';
import { TITLE_MAX } from '@purr/shared';
import { parseQuickAdd, type Token } from '../../lib/quick-add';
import { dueLabel } from '../../lib/dates';
import { useUiStore } from '../../stores/uiStore';
import { QUICK_ADD_PLACEHOLDERS } from '../theme/copy';
import { createTask } from './actions';

const TOKEN_CLASS: Record<Token['kind'], string> = {
  text: 'text-text',
  tag: 'text-accent-2',
  priority: 'text-warn',
  due: 'text-mint',
};

/**
 * Shell-prompt quick-add (design.md §6.2, TASK-01). Inline tokens are highlighted
 * live like code; Enter adds on the next frame and keeps focus.
 */
export function QuickAdd({
  autoFocus = false,
  onAdded,
}: {
  autoFocus?: boolean;
  onAdded?: () => void;
}) {
  const [value, setValue] = useState('');
  const [shake, setShake] = useState(0);
  const [ph, setPh] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const overlay = useRef<HTMLDivElement>(null);
  const focusTick = useUiStore((s) => s.quickAddFocusTick);
  const parsed = useMemo(() => parseQuickAdd(value), [value]);
  const id = useId();

  useEffect(() => {
    if (focusTick || autoFocus) input.current?.focus();
  }, [focusTick, autoFocus]);

  useEffect(() => {
    if (value) return;
    const t = setInterval(() => setPh((p) => (p + 1) % QUICK_ADD_PLACEHOLDERS.length), 4000);
    return () => clearInterval(t);
  }, [value]);

  // Keep the highlight overlay aligned with the input's horizontal scroll.
  const sync = () => {
    if (overlay.current && input.current)
      overlay.current.style.transform = `translateX(${-input.current.scrollLeft}px)`;
  };
  useLayoutEffect(sync, [value]);

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (!parsed.title) {
      setShake((n) => n + 1); // TASK-01 AC4: nothing is sent
      return;
    }
    createTask(parsed);
    setValue('');
    input.current?.focus();
    onAdded?.();
  };

  const chips = parsed.tokens.filter((t) => t.kind !== 'text');

  return (
    <form onSubmit={submit} className="w-full" aria-label="add a task">
      <div key={shake} className={`glass rounded-card px-4 py-3 ${shake ? 'shake' : ''}`}>
        <label htmlFor={id} className="flex items-center gap-2 font-mono text-[16px] leading-6">
          <span className="hidden shrink-0 text-muted sm:inline" aria-hidden="true">
            ~/tasks $
          </span>
          <span className="shrink-0 text-accent" aria-hidden="true">
            meow add &quot;
          </span>
          <span className="sr-only">new task</span>
          <span className="relative min-w-0 flex-1 overflow-hidden">
            <span
              ref={overlay}
              aria-hidden="true"
              className="pointer-events-none absolute inset-0 whitespace-pre"
            >
              {parsed.tokens.map((t, i) => (
                <span key={i} className={TOKEN_CLASS[t.kind]}>
                  {t.text}
                </span>
              ))}
            </span>
            <input
              ref={input}
              id={id}
              value={value}
              onChange={(e) => setValue(e.target.value)}
              onScroll={sync}
              onKeyDown={(e) => {
                if (e.key === 'Escape') {
                  setValue('');
                  input.current?.blur();
                }
              }}
              maxLength={TITLE_MAX + 80}
              autoComplete="off"
              spellCheck={false}
              enterKeyHint="done"
              placeholder={QUICK_ADD_PLACEHOLDERS[ph]}
              aria-describedby={`${id}-help`}
              className="term-input relative w-full bg-transparent text-transparent outline-none placeholder:text-muted/70 focus-visible:shadow-none focus-visible:outline-none"
            />
          </span>
          <span className="shrink-0 text-accent" aria-hidden="true">
            &quot;
          </span>
        </label>
        <p id={`${id}-help`} className="sr-only">
          Press Enter to add. Use #tag, !high or !zoomies, and @today, @tomorrow or @mon.
        </p>
        {chips.length > 0 && (
          <div className="mt-2 flex flex-wrap gap-1.5" aria-live="polite">
            {chips.map((t, i) => (
              <span
                key={i}
                className={`chip ${t.kind === 'tag' ? 'chip-tag' : ''} ${TOKEN_CLASS[t.kind]}`}
              >
                {t.kind === 'tag' && `#${t.value}`}
                {t.kind === 'priority' && `!${t.value}`}
                {t.kind === 'due' && (
                  <>
                    <CalendarDays size={12} aria-hidden="true" /> {dueLabel(t.value)}
                  </>
                )}
              </span>
            ))}
          </div>
        )}
      </div>
    </form>
  );
}
