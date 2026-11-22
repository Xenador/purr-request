import { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { AnimatePresence, m } from 'motion/react';
import {
  backdrop,
  bottomSheet,
  palette as paletteVariant,
  pick,
  sheet,
} from '../../motion/variants';
import { useMotionPrefs } from '../../motion/useMotionPrefs';

type Kind = 'center' | 'side' | 'bottom' | 'full';

interface Props {
  open: boolean;
  onClose: () => void;
  label: string;
  kind?: Kind;
  children: ReactNode;
  className?: string;
  /** Element to focus on open (defaults to the first focusable). */
  initialFocus?: React.RefObject<HTMLElement | null>;
  /** Scope theme tokens (e.g. partner's theme for a read-only sheet). */
  themeId?: string | undefined;
}

const FOCUSABLE =
  'a[href],button:not([disabled]),input:not([disabled]),textarea:not([disabled]),select:not([disabled]),[tabindex]:not([tabindex="-1"])';

/** Accessible modal (dialog role, focus trap, Esc, focus restore) with themed motion. */
export function Modal({
  open,
  onClose,
  label,
  kind = 'center',
  children,
  className,
  initialFocus,
  themeId,
}: Props) {
  const { reduced } = useMotionPrefs();
  const panel = useRef<HTMLDivElement>(null);
  const restore = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!open) return;
    restore.current = document.activeElement as HTMLElement | null;
    const raf = requestAnimationFrame(() => {
      const target =
        initialFocus?.current ??
        panel.current?.querySelector<HTMLElement>(FOCUSABLE) ??
        panel.current;
      target?.focus();
    });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.stopPropagation();
        onClose();
      } else if (e.key === 'Tab' && panel.current) {
        const items = [...panel.current.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
          (el) => el.offsetParent !== null,
        );
        if (!items.length) return;
        const first = items[0]!;
        const last = items[items.length - 1]!;
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', onKey, true);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('keydown', onKey, true);
      restore.current?.focus?.();
    };
  }, [open, onClose, initialFocus]);

  const variants = kind === 'side' ? sheet : kind === 'bottom' ? bottomSheet : paletteVariant;
  const position =
    kind === 'side'
      ? 'items-stretch justify-end md:p-3'
      : kind === 'bottom'
        ? 'items-end justify-center'
        : kind === 'full'
          ? 'items-stretch justify-stretch'
          : 'items-start justify-center pt-[12vh] px-4';

  return createPortal(
    <AnimatePresence>
      {open && (
        <div className={`fixed inset-0 z-50 flex ${position}`} data-theme={themeId}>
          <m.div
            className="absolute inset-0 bg-black/30"
            variants={pick(backdrop, reduced)}
            initial="initial"
            animate="animate"
            exit="exit"
            onClick={onClose}
            aria-hidden="true"
          />
          <m.div
            ref={panel}
            role="dialog"
            aria-modal="true"
            aria-label={label}
            tabIndex={-1}
            variants={pick(variants, reduced)}
            initial="initial"
            animate="animate"
            exit="exit"
            className={`glass relative text-text outline-none ${className ?? ''}`}
            style={{ background: 'var(--c-glass-solid)' }}
          >
            {children}
          </m.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
