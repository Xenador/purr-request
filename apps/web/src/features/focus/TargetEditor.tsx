import { useEffect, useRef, useState } from 'react';
import { Minus, Plus } from 'lucide-react';
import { FOCUS_TARGET_MAX, FOCUS_TARGET_MIN } from '@purr/shared';
import { runFocus } from '../../app/queryClient';
import { formatTargetHours } from './format';

/** 15-minute steps up to 1 h, 30-minute steps above. */
export function stepTarget(min: number, dir: 1 | -1): number {
  const size = (dir > 0 ? min < 60 : min <= 60) ? 15 : 30;
  return Math.min(FOCUS_TARGET_MAX, Math.max(FOCUS_TARGET_MIN, min + dir * size));
}

/** Daily target stepper (FOCUS-05). Shows instantly; one optimistic PUT after clicks settle. */
export function TargetEditor({ targetMin }: { targetMin: number }) {
  const [draft, setDraft] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  const value = draft ?? targetMin;

  useEffect(() => () => clearTimeout(timer.current), []);

  const change = (dir: 1 | -1) => {
    const next = stepTarget(value, dir);
    if (next === value) return;
    setDraft(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => {
      setDraft(null);
      void runFocus({ kind: 'target', targetMin: next });
    }, 450);
  };

  const btn =
    'press flex h-11 w-11 items-center justify-center rounded-full hover:bg-hover disabled:opacity-40';
  return (
    <div className="flex items-center gap-1" role="group" aria-label="daily focus target">
      <button
        type="button"
        className={btn}
        onClick={() => change(-1)}
        disabled={value <= FOCUS_TARGET_MIN}
        aria-label="lower daily target"
      >
        <Minus size={16} aria-hidden="true" />
      </button>
      <output aria-live="polite" className="min-w-[4.5ch] text-center font-mono text-[15px]">
        {formatTargetHours(value)}
      </output>
      <button
        type="button"
        className={btn}
        onClick={() => change(1)}
        disabled={value >= FOCUS_TARGET_MAX}
        aria-label="raise daily target"
      >
        <Plus size={16} aria-hidden="true" />
      </button>
    </div>
  );
}
