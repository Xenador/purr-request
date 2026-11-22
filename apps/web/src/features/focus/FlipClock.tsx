import { useState } from 'react';
import { useMotionPrefs } from '../../motion/useMotionPrefs';

/**
 * One split-flap card. When the value changes, the top leaf (old value) folds down to 90°,
 * then the bottom leaf (new value) unfolds from 90° to 0. Only `transform` animates
 * (Motion Agent rule); reduced motion swaps the fold for a 150 ms cross-fade.
 */
function FlipDigit({ value, reduced }: { value: string; reduced: boolean }) {
  const [s, setS] = useState({ cur: value, prev: value, n: 0 });
  // Adjust state while rendering when the prop changes (no effect → no extra frame).
  if (s.cur !== value) setS({ cur: value, prev: s.cur, n: s.n + 1 });

  return (
    <span className={`flip-card${reduced ? ' flip-reduced' : ''}`} aria-hidden="true">
      <span className="flip-half flip-top">
        <span>{s.cur}</span>
      </span>
      <span className="flip-half flip-bottom">
        <span>{s.n ? s.prev : s.cur}</span>
      </span>
      {s.n > 0 && (
        <span key={`t${s.n}`} className="flip-half flip-top flip-leaf-top">
          <span>{s.prev}</span>
        </span>
      )}
      {s.n > 0 && (
        <span
          key={`b${s.n}`}
          className="flip-half flip-bottom flip-leaf-bottom"
          onAnimationEnd={() => setS((x) => ({ ...x, prev: x.cur }))}
        >
          <span>{s.cur}</span>
        </span>
      )}
    </span>
  );
}

interface Props {
  /** e.g. `49:59`, `1:59:59` or `02:15`. Digits flip, separators don't. */
  text: string;
  /** Screen-reader label, e.g. "49 minutes left". */
  label: string;
  size?: 'lg' | 'sm';
  dim?: boolean;
}

/** Animated flip clock (FOCUS-01). */
export function FlipClock({ text, label, size = 'lg', dim }: Props) {
  const { reduced } = useMotionPrefs();
  return (
    <div
      role="timer"
      aria-label={label}
      className={`flip-clock flip-${size}${dim ? ' flip-dim' : ''}`}
    >
      {[...text].map((ch, i) =>
        /\d/.test(ch) ? (
          // Key by position from the right so H:MM:SS → MM:SS keeps the seconds cards stable.
          <FlipDigit key={text.length - i} value={ch} reduced={reduced} />
        ) : (
          <span key={`sep${text.length - i}`} className="flip-sep" aria-hidden="true">
            {ch}
          </span>
        ),
      )}
    </div>
  );
}
