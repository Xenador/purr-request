import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onlineManager } from '@tanstack/react-query';
import type { FocusSession } from '@purr/shared';
import { queryClient, runFocus } from '../src/app/queryClient';
import { qk } from '../src/app/queryKeys';
import type { Session } from '../src/features/auth/session';
import { mergeServerFocus } from '../src/features/focus/cache';
import {
  clockDigits,
  formatDuration,
  formatTargetHours,
  hoursMinutesDigits,
} from '../src/features/focus/format';
import { activeSession, justCompleted, summarize } from '../src/features/focus/hooks';
import { stepTarget } from '../src/features/focus/TargetEditor';

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), success: vi.fn(), dismiss: vi.fn() }),
}));

const MIN = 60_000;
const ME = 'u1';
const id1 = '019a8a3e-7c2b-7c00-8a00-0000000000f1';
const id2 = '019a8a3e-7c2b-7c00-8a00-0000000000f2';
const T0 = Date.parse('2026-11-22T04:30:00.000Z'); // 10:00 IST
const iso = (t: number) => new Date(t).toISOString();

const running: FocusSession = {
  id: id1,
  ownerId: ME,
  day: '2026-11-22',
  presetMin: 50,
  startedAt: iso(T0),
  pausedAt: null,
  pausedMs: 0,
  endedAt: null,
  status: 'running',
  updatedAt: iso(T0),
};

type Handler = (url: string, init: RequestInit) => Promise<Response> | Response;
let handler: Handler;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
const mine = () => queryClient.getQueryData<FocusSession[]>(qk.focusMine) ?? [];
const session = () => queryClient.getQueryData<Session>(qk.bootstrap)!;

beforeEach(() => {
  queryClient.clear();
  queryClient.getMutationCache().clear();
  onlineManager.setOnline(true);
  queryClient.setQueryData<Session>(qk.bootstrap, {
    me: {
      id: ME,
      username: 'a',
      displayName: 'A',
      themeId: 'void',
      mascot: 'byte',
      preferences: { sound: false, wallpaperMotion: 'auto', reducedMotion: 'system' },
      focusTargetMin: 240,
    },
    partner: { id: 'u2', displayName: 'B', themeId: 'mochi', mascot: 'mochi', focusTargetMin: 120 },
    serverTime: '',
  });
  queryClient.setQueryData(qk.focusMine, [running]);
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit) => handler(url, init)),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('optimistic focus mutations (FOCUS-01, FOCUS-02)', () => {
  it('start shows instantly, stops the previous session, then reconciles', async () => {
    let resolve!: (r: Response) => void;
    handler = () => new Promise((r) => (resolve = r));
    const startedAt = iso(T0 + 10 * MIN);
    const p = runFocus({
      kind: 'start',
      input: { id: id2, day: '2026-11-22', presetMin: 30, startedAt },
    });
    await Promise.resolve();
    expect(mine().map((s) => [s.id, s.status])).toEqual([
      [id1, 'stopped'],
      [id2, 'running'],
    ]);
    expect(mine()[0]!.endedAt).toBe(startedAt);

    const server = { ...mine()[1]!, updatedAt: iso(T0 + 11 * MIN) };
    resolve(json(server, 201));
    await p;
    expect(mine()[1]!.updatedAt).toBe(server.updatedAt);
  });

  it('pause applies the state machine before the network answers', async () => {
    let resolve!: (r: Response) => void;
    handler = (url, init) => {
      expect(url).toBe(`/api/focus/sessions/${id1}`);
      expect(JSON.parse(String(init.body))).toMatchObject({ action: 'pause' });
      return new Promise((r) => (resolve = r));
    };
    const at = iso(T0 + 5 * MIN);
    const p = runFocus({ kind: 'action', id: id1, action: 'pause', at });
    await Promise.resolve();
    expect(mine()[0]).toMatchObject({ status: 'paused', pausedAt: at });
    resolve(json({ ...mine()[0]!, updatedAt: at }));
    await p;
    expect(mine()[0]!.status).toBe('paused');
  });

  it('rolls back a failed start and restores the stopped session', async () => {
    handler = () => json({ error: { code: 'VALIDATION_ERROR', message: 'bad day' } }, 400);
    await runFocus({
      kind: 'start',
      input: { id: id2, day: '2026-11-22', presetMin: 30, startedAt: iso(T0 + MIN) },
    });
    expect(mine()).toEqual([running]);
  });

  it('target updates the session optimistically and rolls back on failure', async () => {
    let resolve!: (r: Response) => void;
    handler = () => new Promise((r) => (resolve = r));
    const p = runFocus({ kind: 'target', targetMin: 300 });
    await Promise.resolve();
    expect(session().me.focusTargetMin).toBe(300);
    resolve(json({ error: { code: 'VALIDATION_ERROR', message: 'nope' } }, 400));
    await p;
    expect(session().me.focusTargetMin).toBe(240);
  });

  it('bootstrap merge keeps a session whose mutation is still pending', async () => {
    handler = () => new Promise(() => undefined); // never answers
    void runFocus({ kind: 'action', id: id1, action: 'pause', at: iso(T0 + MIN) });
    await Promise.resolve();
    const merged = mergeServerFocus(queryClient, [running]);
    expect(merged[0]!.status).toBe('paused');
  });
});

describe('totals, daily reset and helpers (FOCUS-04)', () => {
  it("today's total resets at IST midnight; the week keeps yesterday", () => {
    const done = { ...running, status: 'completed' as const, endedAt: iso(T0 + 50 * MIN) };
    const sameDay = summarize([done], T0 + 60 * MIN);
    expect(sameDay.todayMs).toBe(50 * MIN);
    // 2026-11-23 00:00 IST = 2026-11-22T18:30Z
    const nextDay = summarize([done], Date.parse('2026-11-22T18:30:00Z'));
    expect(nextDay.today).toBe('2026-11-23');
    expect(nextDay.todayMs).toBe(0);
    expect(nextDay.weekMs).toBe(50 * MIN);
    expect(nextDay.days).toHaveLength(7);
  });

  it('activeSession ignores a running session past its end; justCompleted is recent only', () => {
    expect(activeSession([running], T0 + 10 * MIN)?.id).toBe(id1);
    expect(activeSession([running], T0 + 51 * MIN)).toBeUndefined();
    const done = { ...running, status: 'completed' as const, endedAt: iso(T0 + 50 * MIN) };
    expect(justCompleted([done], T0 + 50 * MIN + 2000)?.id).toBe(id1);
    expect(justCompleted([done], T0 + 52 * MIN)).toBeUndefined();
  });

  it('formats clock digits and durations', () => {
    expect(clockDigits(50 * MIN, false)).toBe('50:00');
    expect(clockDigits(119 * MIN + 59_001, true)).toBe('2:00:00');
    expect(clockDigits(61_500, false)).toBe('01:02');
    expect(clockDigits(-5, false)).toBe('00:00');
    expect(hoursMinutesDigits(135 * MIN)).toBe('02:15');
    expect(formatDuration(125 * MIN)).toBe('2h 05m');
    expect(formatDuration(45 * MIN)).toBe('45m');
    expect(formatTargetHours(90)).toBe('1.5h');
  });

  it('target stepper: 15-minute steps up to 1 h, 30 above, clamped', () => {
    expect(stepTarget(240, 1)).toBe(270);
    expect(stepTarget(60, -1)).toBe(45);
    expect(stepTarget(45, 1)).toBe(60);
    expect(stepTarget(60, 1)).toBe(90);
    expect(stepTarget(15, -1)).toBe(15);
    expect(stepTarget(960, 1)).toBe(960);
  });
});
