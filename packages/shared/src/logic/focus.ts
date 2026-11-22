import {
  FOCUS_RETENTION_DAYS,
  FOCUS_TZ_OFFSET_MIN,
  type FocusAction,
  type FocusStatus,
} from '../constants/focus.js';
import type { FocusSession } from '../schemas/focus.js';

/**
 * Pure focus-session maths, shared by the API (authoritative) and the web app (optimistic).
 * See docs/focus-sessions.md for the model and formulas.
 */

const MIN_MS = 60_000;
const DAY_MS = 86_400_000;
const ms = (iso: string) => Date.parse(iso);
const iso = (t: number) => new Date(t).toISOString();

/** The fields the maths needs; lets callers pass DB docs or DTOs. */
export type FocusTiming = Pick<
  FocusSession,
  'presetMin' | 'startedAt' | 'pausedAt' | 'pausedMs' | 'endedAt' | 'status'
>;

export const plannedMs = (s: Pick<FocusSession, 'presetMin'>) => s.presetMin * MIN_MS;

export const isActiveFocus = (s: Pick<FocusSession, 'status'>) =>
  s.status === 'running' || s.status === 'paused';

/** When a running session reaches 0:00 if it is never paused again. */
export const naturalEndAt = (s: FocusTiming) => ms(s.startedAt) + s.pausedMs + plannedMs(s);

/** Focused time so far: wall time minus paused time, capped at the preset. */
export function focusedMs(s: FocusTiming, now: number): number {
  const end = s.endedAt ? ms(s.endedAt) : s.pausedAt ? ms(s.pausedAt) : now;
  return Math.max(0, Math.min(plannedMs(s), end - ms(s.startedAt) - s.pausedMs));
}

export const remainingMs = (s: FocusTiming, now: number) => plannedMs(s) - focusedMs(s, now);

/** A running session past its natural end is completed even before anyone tells the server. */
export function effectiveStatus(s: FocusTiming, now: number): FocusStatus {
  if (s.status === 'running' && now >= naturalEndAt(s)) return 'completed';
  return s.status;
}

export class FocusTransitionError extends Error {
  constructor(
    readonly from: FocusStatus,
    readonly action: FocusAction,
  ) {
    super(`cannot ${action} a ${from} session`);
    this.name = 'FocusTransitionError';
  }
}

/** True when replaying `action` would be a no-op (offline replays, double clicks). */
export function isFocusActionApplied(s: Pick<FocusSession, 'status'>, action: FocusAction) {
  switch (action) {
    case 'pause':
      return s.status === 'paused';
    case 'resume':
      return s.status === 'running';
    default:
      return s.status === 'completed' || s.status === 'stopped';
  }
}

/**
 * The state machine. `at` is the moment the user acted (epoch ms).
 * running ⇄ paused, running|paused → stopped|completed.
 * A running session already past its natural end always ends `completed` at that end.
 */
export function applyFocusAction<S extends FocusTiming>(s: S, action: FocusAction, at: number): S {
  if (!isActiveFocus(s)) throw new FocusTransitionError(s.status, action);

  if (s.status === 'running' && at >= naturalEndAt(s)) {
    return { ...s, status: 'completed', pausedAt: null, endedAt: iso(naturalEndAt(s)) };
  }

  const pausedSince = s.pausedAt ? Math.max(0, at - ms(s.pausedAt)) : 0;
  switch (action) {
    case 'pause':
      if (s.status !== 'running') throw new FocusTransitionError(s.status, action);
      return { ...s, status: 'paused', pausedAt: iso(at) };
    case 'resume':
      if (s.status !== 'paused') throw new FocusTransitionError(s.status, action);
      return { ...s, status: 'running', pausedAt: null, pausedMs: s.pausedMs + pausedSince };
    case 'stop':
    case 'complete': {
      const pausedMs = s.pausedMs + pausedSince;
      const end = Math.min(at, ms(s.startedAt) + pausedMs + plannedMs(s));
      return {
        ...s,
        status: action === 'stop' ? 'stopped' : 'completed',
        pausedAt: null,
        pausedMs,
        endedAt: iso(end),
      };
    }
  }
}

/** IST calendar day for an instant. */
export const dayKeyAt = (t: number, offsetMin = FOCUS_TZ_OFFSET_MIN) =>
  new Date(t + offsetMin * MIN_MS).toISOString().slice(0, 10);

export function addDayKeys(day: string, n: number): string {
  return new Date(Date.parse(`${day}T00:00:00Z`) + n * DAY_MS).toISOString().slice(0, 10);
}

/** The retained window, oldest first, ending today. */
export function lastNDayKeys(today: string, n = FOCUS_RETENTION_DAYS): string[] {
  return Array.from({ length: n }, (_, i) => addDayKeys(today, i - (n - 1)));
}

/**
 * When a session's record expires: IST midnight that starts `day + 7`, i.e. the moment `day`
 * becomes the 8th day back and leaves the 7-day window.
 */
export function focusExpireAt(day: string): Date {
  const midnightUtc = Date.parse(`${addDayKeys(day, FOCUS_RETENTION_DAYS)}T00:00:00Z`);
  return new Date(midnightUtc - FOCUS_TZ_OFFSET_MIN * MIN_MS);
}

export interface DayTotal {
  day: string;
  ms: number;
}

/** Focused ms per day for `days` (in that order). Sessions count toward the day they started. */
export function dayTotals(
  sessions: ReadonlyArray<FocusTiming & { day: string }>,
  days: readonly string[],
  now: number,
): DayTotal[] {
  const by = new Map(days.map((d) => [d, 0]));
  for (const s of sessions) {
    const cur = by.get(s.day);
    if (cur !== undefined) by.set(s.day, cur + focusedMs(s, now));
  }
  return days.map((day) => ({ day, ms: by.get(day) ?? 0 }));
}
