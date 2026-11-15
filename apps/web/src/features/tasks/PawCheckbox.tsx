import { useEffect, useRef, useState, type MouseEvent } from 'react';
import { AnimatePresence, m } from 'motion/react';
import type { ThemeId } from '@purr/shared';
import { PawIcon } from '../../components/ui/icons';
import { durMs, spring } from '../../motion/tokens';
import { pawStamp, pick } from '../../motion/variants';

interface Props {
  checked: boolean;
  theme: ThemeId;
  readOnly?: boolean | undefined;
  reduced: boolean;
  label: string;
  onToggle?: ((origin: { x: number; y: number }) => void) | undefined;
}

/**
 * Theme-specific completion control (design.md §4.1/§4.2):
 * Void — a terminal `[ ]` that types `[x]`, then a green paw stamp;
 * Mochi — a round paw pad that boops (squash & stretch).
 */
export function PawCheckbox({ checked, theme, readOnly, reduced, label, onToggle }: Props) {
  const was = useRef(checked);
  const [typed, setTyped] = useState(checked ? '[x]' : '[ ]');
  const [stamp, setStamp] = useState(false);

  useEffect(() => {
    const justChecked = checked && !was.current;
    was.current = checked;
    if (!checked) {
      setTyped('[ ]');
      setStamp(false);
      return;
    }
    if (!justChecked || reduced || theme !== 'void') {
      setTyped('[x]');
      if (justChecked) setStamp(true);
      return;
    }
    const frames = ['[', '[x', '[x]'];
    let i = 0;
    setTyped('');
    const t = setInterval(() => {
      setTyped(frames[i] ?? '[x]');
      i++;
      if (i >= frames.length) {
        clearInterval(t);
        setStamp(true);
      }
    }, durMs.typeChar);
    return () => clearInterval(t);
  }, [checked, reduced, theme]);

  useEffect(() => {
    if (!stamp) return;
    const t = setTimeout(() => setStamp(false), 1200);
    return () => clearTimeout(t);
  }, [stamp]);

  const click = (e: MouseEvent<HTMLButtonElement>) => {
    e.stopPropagation();
    const r = e.currentTarget.getBoundingClientRect();
    onToggle?.({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  };

  const common = {
    type: 'button' as const,
    role: 'checkbox',
    'aria-checked': checked,
    'aria-label': label,
    'aria-readonly': readOnly || undefined,
    disabled: readOnly,
    onClick: readOnly ? undefined : click,
    'data-checkbox': '',
  };

  return (
    <span className="relative inline-flex h-11 w-11 shrink-0 items-center justify-center">
      {theme === 'void' ? (
        <button
          {...common}
          className="press flex h-11 w-11 items-center justify-center rounded font-mono text-[15px] font-semibold text-accent disabled:cursor-default"
        >
          <span aria-hidden="true" className="inline-block w-[3ch] text-left">
            {typed}
          </span>
        </button>
      ) : (
        <m.button
          {...common}
          {...(readOnly || reduced ? {} : { whileTap: { scaleX: 1.15, scaleY: 0.82 } })}
          animate={checked && !reduced ? { scale: [1, 0.85, 1.12, 1] } : { scale: 1 }}
          transition={reduced ? { duration: 0 } : { duration: 0.35 }}
          className="flex h-11 w-11 items-center justify-center rounded-full disabled:cursor-default"
        >
          <span
            aria-hidden="true"
            className="flex h-7 w-7 items-center justify-center rounded-full border-2 border-accent-ui transition-colors duration-150"
            style={{
              background: checked ? 'var(--c-accent)' : 'transparent',
              color: checked ? 'var(--c-on-accent)' : 'var(--c-accent-ui)',
            }}
          >
            <PawIcon size={15} style={{ opacity: checked ? 1 : 0.35 }} />
          </span>
        </m.button>
      )}
      <AnimatePresence>
        {stamp && theme === 'void' && (
          <m.span
            key="stamp"
            variants={pick(pawStamp, reduced)}
            initial="initial"
            animate="animate"
            exit="exit"
            transition={spring.snappy}
            className="pointer-events-none absolute -top-1 -right-1 text-paw"
            aria-hidden="true"
          >
            <PawIcon size={14} />
          </m.span>
        )}
      </AnimatePresence>
    </span>
  );
}
