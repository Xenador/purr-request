import { Timer } from 'lucide-react';
import { isActiveFocus, remainingMs, type Partner } from '@purr/shared';
import { useUiStore } from '../../stores/uiStore';
import { clockDigits, formatDuration } from './format';
import { activeSession, summarize, useNow, usePartnerFocus } from './hooks';

/** "focusing · 32:10 left" on the partner's desk; opens their read-only focus tab (FOCUS-07). */
export function PartnerFocusChip({ partner }: { partner: Partner }) {
  const sessions = usePartnerFocus();
  const set = useUiStore((s) => s.set);
  const now = useNow(sessions.some(isActiveFocus));
  const active = activeSession(sessions, now);
  const todayMs = summarize(sessions, now).todayMs;
  if (!active && !todayMs) return null;

  const text = active
    ? `${active.status === 'paused' ? 'paused' : 'focusing'} · ${clockDigits(remainingMs(active, now), active.presetMin >= 60)} left`
    : `focused ${formatDuration(todayMs)} today`;
  return (
    <button
      type="button"
      onClick={() => set({ focusOpen: true, focusTab: 'partner' })}
      className="chip press ml-auto flex min-h-9 items-center gap-1.5 px-3 font-mono text-[12px] tabular-nums hover:bg-hover"
      aria-label={`${partner.displayName} ${text}. open their focus`}
    >
      {active?.status === 'running' ? (
        <span className="h-2 w-2 animate-pulse rounded-full bg-accent" aria-hidden="true" />
      ) : (
        <Timer size={13} aria-hidden="true" className="text-accent" />
      )}
      <span aria-hidden="true">{text}</span>
    </button>
  );
}
