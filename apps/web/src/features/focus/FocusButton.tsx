import { Pause, Timer } from 'lucide-react';
import { isActiveFocus, remainingMs } from '@purr/shared';
import { useUiStore } from '../../stores/uiStore';
import { clockDigits } from './format';
import { activeSession, useMyFocus, useNow } from './hooks';

/** Top-bar entry to the focus overlay; becomes a live countdown chip during a session. */
export function FocusButton() {
  const mine = useMyFocus();
  const set = useUiStore((s) => s.set);
  const now = useNow(mine.some(isActiveFocus));
  const active = activeSession(mine, now);
  const open = () => set({ focusOpen: true, focusTab: 'mine' });

  if (!active) {
    return (
      <button
        type="button"
        onClick={open}
        className="press flex h-11 w-11 items-center justify-center rounded-full text-text hover:bg-hover"
        aria-label="focus"
      >
        <Timer size={18} aria-hidden="true" />
      </button>
    );
  }
  const left = remainingMs(active, now);
  const paused = active.status === 'paused';
  return (
    <button
      type="button"
      onClick={open}
      className="press flex h-11 items-center gap-1.5 rounded-full px-3 font-mono text-[13px] text-text tabular-nums hover:bg-hover"
      aria-label={`focus: ${Math.ceil(left / 60_000)} minutes left${paused ? ', paused' : ''}`}
    >
      {paused ? (
        <Pause size={14} aria-hidden="true" className="text-accent" />
      ) : (
        <Timer size={14} aria-hidden="true" className="text-accent" />
      )}
      <span aria-hidden="true">{clockDigits(left, active.presetMin >= 60)}</span>
    </button>
  );
}
