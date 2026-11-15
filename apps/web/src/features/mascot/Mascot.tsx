import { memo, useEffect, useRef, type CSSProperties } from 'react';
import type { Mascot as MascotKind } from '@purr/shared';
import { useMotionPrefs } from '../../motion/useMotionPrefs';
import type { MascotState } from './mascotStore';

export interface MascotProps {
  kind: MascotKind;
  state?: MascotState;
  size?: number;
  /** Pupils follow the cursor (desktop, motion allowed). */
  trackCursor?: boolean;
  className?: string;
  style?: CSSProperties;
  /** Hover lifts the head (login picker). */
  liftOnHover?: boolean;
}

const MAX_PUPIL = 6;

/**
 * Original mascots "Byte" (black cat) and "Mochi" (calico), built as layered SVG
 * (D-008). Behind this API they can later be swapped for dotLottie files.
 * Decorative: always aria-hidden.
 */
export const Mascot = memo(function Mascot({
  kind,
  state = 'idle',
  size = 96,
  trackCursor = false,
  className,
  style,
  liftOnHover,
}: MascotProps) {
  const pupils = useRef<SVGGElement>(null);
  const svg = useRef<SVGSVGElement>(null);
  const { reduced } = useMotionPrefs();

  useEffect(() => {
    if (!trackCursor || reduced || !window.matchMedia('(pointer: fine)').matches) return;
    const pupilEl = pupils.current;
    let frame = 0;
    let last: PointerEvent | undefined;
    const update = () => {
      frame = 0;
      const el = svg.current;
      const p = pupils.current;
      if (!el || !p || !last) return;
      const r = el.getBoundingClientRect();
      const cx = r.left + r.width / 2;
      const cy = r.top + r.height * 0.43;
      const dx = last.clientX - cx;
      const dy = last.clientY - cy;
      const dist = Math.hypot(dx, dy) || 1;
      const toVb = 120 / r.width;
      // Max travel: MAX_PUPIL screen px, but never outside the eye (~3 viewBox units).
      const max = Math.min(MAX_PUPIL * toVb, 3);
      const mag = Math.min(1, dist / 300) * max;
      const tx = (dx / dist) * mag;
      const ty = (dy / dist) * mag * 0.5;
      p.style.transform = `translate(${tx.toFixed(2)}px, ${ty.toFixed(2)}px)`;
    };
    const onMove = (e: PointerEvent) => {
      last = e;
      if (!frame) frame = requestAnimationFrame(update);
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => {
      window.removeEventListener('pointermove', onMove);
      if (frame) cancelAnimationFrame(frame);
      if (pupilEl) pupilEl.style.transform = '';
    };
  }, [trackCursor, reduced]);

  return (
    <svg
      ref={svg}
      className={`mascot ${liftOnHover ? 'mascot-lift' : ''} ${className ?? ''}`}
      data-kind={kind}
      data-state={state}
      width={size}
      height={size}
      viewBox="0 0 120 120"
      aria-hidden="true"
      focusable="false"
      style={style}
    >
      <g className="m-all">
        {kind === 'byte' ? <ByteBody /> : <MochiBody />}
        <g className="m-head">
          {kind === 'byte' ? <ByteHead /> : <MochiHead />}
          <g className="m-eyes">
            <ellipse
              className="m-eye"
              cx="50"
              cy="52"
              rx={kind === 'byte' ? 5.5 : 4.5}
              ry={kind === 'byte' ? 6.5 : 5}
            />
            <ellipse
              className="m-eye"
              cx="70"
              cy="52"
              rx={kind === 'byte' ? 5.5 : 4.5}
              ry={kind === 'byte' ? 6.5 : 5}
            />
            <g ref={pupils}>
              {kind === 'byte' ? (
                <>
                  <ellipse className="m-pupil" cx="50" cy="52" rx="1.8" ry="5" />
                  <ellipse className="m-pupil" cx="70" cy="52" rx="1.8" ry="5" />
                </>
              ) : (
                <>
                  <circle className="m-shine" cx="51.5" cy="50" r="1.6" />
                  <circle className="m-shine" cx="71.5" cy="50" r="1.6" />
                </>
              )}
            </g>
          </g>
          <g className="m-eyes-happy">
            <path className="m-stroke" d="M45 54 Q50 47 55 54" />
            <path className="m-stroke" d="M65 54 Q70 47 75 54" />
          </g>
          <g className="m-eyes-closed">
            <path className="m-stroke" d="M45 52 Q50 56 55 52" />
            <path className="m-stroke" d="M65 52 Q70 56 75 52" />
          </g>
          <path className="m-nose" d="M57.5 60 L62.5 60 L60 63 Z" />
          <path className="m-stroke" d="M55.5 65 Q58 67.5 60 64.5 Q62 67.5 64.5 65" />
          <g>
            <line className="m-whisker" x1="36" y1="60" x2="22" y2="57" />
            <line className="m-whisker" x1="36" y1="63" x2="22" y2="65" />
            <line className="m-whisker" x1="84" y1="60" x2="98" y2="57" />
            <line className="m-whisker" x1="84" y1="63" x2="98" y2="65" />
          </g>
        </g>
        <g className="m-zzz">
          <text x="86" y="26">
            z
          </text>
          <text x="94" y="16" fontSize="9">
            z
          </text>
        </g>
      </g>
    </svg>
  );
});

function ByteBody() {
  return (
    <>
      <g className="m-tail">
        <path className="m-tail-stroke" d="M82 104 C102 104 108 86 100 70 C96 62 100 56 104 54" />
      </g>
      <g className="m-body">
        <ellipse className="m-fur" cx="60" cy="88" rx="27" ry="25" />
        <ellipse className="m-fur-2" cx="60" cy="92" rx="13" ry="15" opacity="0.6" />
      </g>
      <g className="m-paw-l">
        <ellipse className="m-fur" cx="49" cy="110" rx="8" ry="4.5" />
      </g>
      <g className="m-paw-r">
        <ellipse className="m-fur" cx="71" cy="110" rx="8" ry="4.5" />
      </g>
    </>
  );
}

function ByteHead() {
  return (
    <>
      <g className="m-ear-l">
        <path className="m-fur" d="M38 42 L35 14 L57 31 Z" />
        <path className="m-inner-ear" d="M40 36 L39 21 L51 31 Z" />
      </g>
      <g className="m-ear-r">
        <path className="m-fur" d="M82 42 L85 14 L63 31 Z" />
        <path className="m-inner-ear" d="M80 36 L81 21 L69 31 Z" />
      </g>
      <ellipse className="m-fur" cx="60" cy="53" rx="26" ry="23" />
    </>
  );
}

function MochiBody() {
  return (
    <>
      <g className="m-body">
        <ellipse className="m-fur" cx="60" cy="90" rx="32" ry="24" />
        <path className="m-patch-a" d="M76 74 C90 76 94 92 88 102 C80 96 74 86 76 74 Z" />
        <path className="m-patch-b" d="M34 92 C36 84 44 80 50 84 C46 92 40 98 34 92 Z" />
        <path
          className="m-tail-stroke"
          d="M90 104 C104 104 106 92 98 88"
          style={{ stroke: 'var(--m-patch-a)' }}
        />
      </g>
      <g className="m-paw-l">
        <ellipse className="m-fur" cx="48" cy="111" rx="9" ry="5" />
        <ellipse className="m-blush" cx="48" cy="111" rx="4" ry="2" />
      </g>
      <g className="m-paw-r">
        <ellipse className="m-fur" cx="72" cy="111" rx="9" ry="5" />
        <ellipse className="m-blush" cx="72" cy="111" rx="4" ry="2" />
      </g>
    </>
  );
}

function MochiHead() {
  return (
    <>
      <g className="m-ear-l">
        <path className="m-patch-a" d="M36 44 L33 20 L55 33 Z" />
        <path className="m-inner-ear" d="M38 38 L37 26 L48 33 Z" />
      </g>
      <g className="m-ear-r">
        <path className="m-patch-b" d="M84 44 L87 20 L65 33 Z" />
        <path className="m-inner-ear" d="M82 38 L83 26 L72 33 Z" />
      </g>
      <ellipse className="m-fur" cx="60" cy="55" rx="28" ry="24" />
      <path
        className="m-patch-a"
        d="M38 42 C44 32 56 31 60 34 C56 44 46 50 34 52 C34 48 35 45 38 42 Z"
      />
      <path className="m-patch-b" d="M74 34 C80 35 86 41 87 48 C82 47 76 43 74 34 Z" />
      <ellipse className="m-blush" cx="43" cy="62" rx="5" ry="3" />
      <ellipse className="m-blush" cx="77" cy="62" rx="5" ry="3" />
    </>
  );
}
