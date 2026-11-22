import { useEffect, useMemo, useState } from 'react';
import { skipToken, useQuery } from '@tanstack/react-query';
import {
  dayKeyAt,
  dayTotals,
  effectiveStatus,
  isActiveFocus,
  lastNDayKeys,
  type DayTotal,
  type FocusSession,
} from '@purr/shared';
import { qk } from '../../app/queryKeys';
import { useClockNow } from '../wallpaper/useTimeSlot';

const EMPTY: FocusSession[] = [];

/** Cache-only reads: seeded by bootstrap, kept fresh by mutations (mine) and SSE (partner). */
export function useMyFocus(): FocusSession[] {
  return (
    useQuery<FocusSession[]>({ queryKey: qk.focusMine, queryFn: skipToken, staleTime: Infinity })
      .data ?? EMPTY
  );
}

export function usePartnerFocus(): FocusSession[] {
  return (
    useQuery<FocusSession[]>({ queryKey: qk.focusPartner, queryFn: skipToken, staleTime: Infinity })
      .data ?? EMPTY
  );
}

/** The session currently running or paused (a running one past its end no longer counts). */
export function activeSession(list: FocusSession[], now: number): FocusSession | undefined {
  return list.findLast((s) => isActiveFocus(s) && effectiveStatus(s, now) !== 'completed');
}

/** Wall clock that ticks every second while `live`, otherwise follows the coarse app clock. */
export function useNow(live: boolean): number {
  const coarse = useClockNow();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live) return;
    // Align ticks to the second so every visible clock flips together.
    let t: ReturnType<typeof setTimeout>;
    const tick = () => {
      setNow(Date.now());
      t = setTimeout(tick, 1000 - (Date.now() % 1000) + 5);
    };
    tick();
    return () => clearTimeout(t);
  }, [live]);
  return live ? now : Math.max(now, coarse);
}

export interface FocusSummary {
  today: string;
  todayMs: number;
  days: DayTotal[];
  weekMs: number;
}

/**
 * Totals for the 7-day window ending today (IST). "Resets every day" falls out of this: today's
 * total only counts sessions whose `day` is today, so it starts at 0 after midnight (FOCUS-04).
 */
export function summarize(list: FocusSession[], now: number): FocusSummary {
  const today = dayKeyAt(now);
  const days = dayTotals(list, lastNDayKeys(today), now);
  return {
    today,
    todayMs: days[days.length - 1]?.ms ?? 0,
    days,
    weekMs: days.reduce((sum, d) => sum + d.ms, 0),
  };
}

export function useFocusSummary(list: FocusSession[], now: number): FocusSummary {
  return useMemo(() => summarize(list, now), [list, now]);
}

/** The most recent session that completed within `withinMs` (drives the "good job" banner). */
export function justCompleted(list: FocusSession[], now: number, withinMs = 8000) {
  const last = list[list.length - 1];
  if (!last || last.status !== 'completed' || !last.endedAt) return undefined;
  return now - Date.parse(last.endedAt) <= withinMs ? last : undefined;
}
