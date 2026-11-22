import { describe, expect, it } from 'vitest';
import {
  FocusActionSchema,
  FocusSessionSchema,
  FocusStartSchema,
  FocusTargetSchema,
  FocusTransitionError,
  ServerEventSchema,
  addDayKeys,
  applyFocusAction,
  dayKeyAt,
  dayTotals,
  effectiveStatus,
  focusExpireAt,
  focusedMs,
  isActiveFocus,
  isFocusActionApplied,
  lastNDayKeys,
  naturalEndAt,
  remainingMs,
  type FocusSession,
} from '../src/index.js';

const id = '019a8a3e-7c2b-7c00-8a00-000000000001';
const MIN = 60_000;
const T0 = Date.parse('2026-11-22T04:30:00.000Z'); // 10:00 IST
const at = (min: number) => T0 + min * MIN;
const iso = (t: number) => new Date(t).toISOString();

const session = (over: Partial<FocusSession> = {}): FocusSession => ({
  id,
  ownerId: 'u1',
  day: '2026-11-22',
  presetMin: 30,
  startedAt: iso(T0),
  pausedAt: null,
  pausedMs: 0,
  endedAt: null,
  status: 'running',
  updatedAt: iso(T0),
  ...over,
});

describe('focus schemas', () => {
  it('accepts a session and rejects bad presets / days', () => {
    expect(FocusSessionSchema.parse(session())).toEqual(session());
    expect(FocusSessionSchema.safeParse(session({ presetMin: 45 as 30 })).success).toBe(false);
    expect(FocusSessionSchema.safeParse(session({ day: '2026-02-30' })).success).toBe(false);
    expect(FocusSessionSchema.safeParse(session({ day: '22-11-2026' })).success).toBe(false);
  });

  it('start / action / target inputs', () => {
    const start = { id, day: '2026-11-22', presetMin: 50, startedAt: iso(T0) };
    expect(FocusStartSchema.parse(start)).toEqual(start);
    expect(FocusStartSchema.safeParse({ ...start, startedAt: 'yesterday' }).success).toBe(false);
    expect(FocusStartSchema.safeParse({ ...start, extra: 1 }).success).toBe(false);
    expect(FocusActionSchema.parse({ action: 'pause', at: iso(T0) }).action).toBe('pause');
    expect(FocusActionSchema.safeParse({ action: 'rewind', at: iso(T0) }).success).toBe(false);
    expect(FocusTargetSchema.parse({ targetMin: 240 }).targetMin).toBe(240);
    for (const targetMin of [10, 1000, 60.5]) {
      expect(FocusTargetSchema.safeParse({ targetMin }).success).toBe(false);
    }
  });

  it('focus events', () => {
    const upserted = { type: 'focus.session.upserted', ownerId: 'u1', session: session() };
    expect(ServerEventSchema.parse(upserted).type).toBe('focus.session.upserted');
    const target = { type: 'focus.target.updated', ownerId: 'u1', targetMin: 60 };
    expect(ServerEventSchema.parse(target).type).toBe('focus.target.updated');
  });
});

describe('focusedMs / remainingMs / effectiveStatus', () => {
  it('counts wall time while running, capped at the preset', () => {
    const s = session();
    expect(focusedMs(s, at(10))).toBe(10 * MIN);
    expect(remainingMs(s, at(10))).toBe(20 * MIN);
    expect(focusedMs(s, at(45))).toBe(30 * MIN);
    expect(focusedMs(s, at(-5))).toBe(0);
  });

  it('freezes while paused and subtracts paused time', () => {
    const paused = session({ status: 'paused', pausedAt: iso(at(10)) });
    expect(focusedMs(paused, at(25))).toBe(10 * MIN);
    const resumed = session({ pausedMs: 5 * MIN });
    expect(focusedMs(resumed, at(20))).toBe(15 * MIN);
    expect(naturalEndAt(resumed)).toBe(at(35));
  });

  it('lazily completes a running session past its end', () => {
    expect(effectiveStatus(session(), at(29))).toBe('running');
    expect(effectiveStatus(session(), at(30))).toBe('completed');
    const paused = session({ status: 'paused', pausedAt: iso(at(1)) });
    expect(effectiveStatus(paused, at(90))).toBe('paused');
  });
});

describe('applyFocusAction', () => {
  it('pause → resume → complete', () => {
    const p = applyFocusAction(session(), 'pause', at(10));
    expect(p).toMatchObject({ status: 'paused', pausedAt: iso(at(10)) });
    const r = applyFocusAction(p, 'resume', at(15));
    expect(r).toMatchObject({ status: 'running', pausedAt: null, pausedMs: 5 * MIN });
    const c = applyFocusAction(r, 'complete', at(40));
    expect(c).toMatchObject({ status: 'completed', endedAt: iso(at(35)) });
    expect(focusedMs(c, at(99))).toBe(30 * MIN);
  });

  it('stop counts actual minutes, including from a paused state', () => {
    const s = applyFocusAction(session(), 'stop', at(12));
    expect(s.status).toBe('stopped');
    expect(focusedMs(s, at(99))).toBe(12 * MIN);
    const p = applyFocusAction(session(), 'pause', at(8));
    const ps = applyFocusAction(p, 'stop', at(20));
    expect(ps).toMatchObject({ status: 'stopped', pausedMs: 12 * MIN });
    expect(focusedMs(ps, at(99))).toBe(8 * MIN);
  });

  it('any action on an overdue running session completes it at the natural end', () => {
    for (const a of ['pause', 'stop', 'resume'] as const) {
      const s = applyFocusAction(session(), a, at(31));
      expect(s).toMatchObject({ status: 'completed', endedAt: iso(at(30)) });
    }
  });

  it('rejects invalid transitions', () => {
    expect(() => applyFocusAction(session(), 'resume', at(1))).toThrow(FocusTransitionError);
    const p = session({ status: 'paused', pausedAt: iso(at(1)) });
    expect(() => applyFocusAction(p, 'pause', at(2))).toThrow('cannot pause a paused session');
    const done = session({ status: 'stopped', endedAt: iso(at(3)) });
    expect(() => applyFocusAction(done, 'stop', at(4))).toThrow(FocusTransitionError);
  });

  it('isFocusActionApplied / isActiveFocus', () => {
    expect(isFocusActionApplied({ status: 'paused' }, 'pause')).toBe(true);
    expect(isFocusActionApplied({ status: 'running' }, 'resume')).toBe(true);
    expect(isFocusActionApplied({ status: 'stopped' }, 'complete')).toBe(true);
    expect(isFocusActionApplied({ status: 'running' }, 'stop')).toBe(false);
    expect(isActiveFocus({ status: 'paused' })).toBe(true);
    expect(isActiveFocus({ status: 'completed' })).toBe(false);
  });
});

describe('days, totals and retention', () => {
  it('uses IST day boundaries', () => {
    expect(dayKeyAt(Date.parse('2026-11-21T18:29:59Z'))).toBe('2026-11-21');
    expect(dayKeyAt(Date.parse('2026-11-21T18:30:00Z'))).toBe('2026-11-22');
    expect(addDayKeys('2026-12-31', 1)).toBe('2027-01-01');
  });

  it('lastNDayKeys returns 7 days, oldest first', () => {
    const days = lastNDayKeys('2026-11-22');
    expect(days).toHaveLength(7);
    expect(days[0]).toBe('2026-11-16');
    expect(days[6]).toBe('2026-11-22');
  });

  it('a day expires at the IST midnight that makes it the 8th day back', () => {
    // 2026-11-15 leaves the window when 2026-11-22 begins in IST (= 2026-11-21T18:30Z).
    expect(focusExpireAt('2026-11-15').toISOString()).toBe('2026-11-21T18:30:00.000Z');
    const today = dayKeyAt(Date.parse('2026-11-21T18:30:00Z'));
    expect(lastNDayKeys(today)).not.toContain('2026-11-15');
  });

  it('dayTotals sums per day in order and ignores days outside the window', () => {
    const days = ['2026-11-21', '2026-11-22'];
    const sessions = [
      session({ status: 'completed', endedAt: iso(at(30)) }),
      session({ startedAt: iso(at(60)) }),
      session({
        day: '2026-11-21',
        status: 'stopped',
        startedAt: iso(at(-1440)),
        endedAt: iso(at(-1440 + 20)),
      }),
      session({ day: '2026-11-01', status: 'stopped', endedAt: iso(at(5)) }),
    ];
    expect(dayTotals(sessions, days, at(70))).toEqual([
      { day: '2026-11-21', ms: 20 * MIN },
      { day: '2026-11-22', ms: 40 * MIN },
    ]);
  });
});
