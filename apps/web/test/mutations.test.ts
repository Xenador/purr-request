import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { onlineManager } from '@tanstack/react-query';
import type { Task } from '@purr/shared';
import { queryClient, runTask } from '../src/app/queryClient';
import { qk } from '../src/app/queryKeys';
import { mergeServerTasks, type LocalTask } from '../src/features/tasks/cache';

vi.mock('sonner', () => ({
  toast: Object.assign(vi.fn(), { error: vi.fn(), custom: vi.fn(), dismiss: vi.fn() }),
}));

const ME = 'u1';
const base: Task = {
  id: '019a8a3e-7c2b-7c00-8a00-000000000001',
  ownerId: ME,
  title: 'existing',
  notes: '',
  status: 'todo',
  priority: 'normal',
  tags: [],
  dueAt: null,
  order: 'a0',
  checklist: [],
  completedAt: null,
  deletedAt: null,
  createdAt: '2026-11-15T00:00:00.000Z',
  updatedAt: '2026-11-15T00:00:00.000Z',
};
const id2 = '019a8a3e-7c2b-7c00-8a00-000000000002';

type Handler = (url: string, init: RequestInit) => Promise<Response> | Response;
let handler: Handler;
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

const mine = () => queryClient.getQueryData<LocalTask[]>(qk.mine) ?? [];

beforeEach(() => {
  queryClient.clear();
  queryClient.getMutationCache().clear();
  onlineManager.setOnline(true);
  queryClient.setQueryData(qk.bootstrap, {
    me: {
      id: ME,
      username: 'a',
      displayName: 'A',
      themeId: 'void',
      mascot: 'byte',
      preferences: { sound: false, wallpaperMotion: 'auto', reducedMotion: 'system' },
    },
    partner: { id: 'u2', displayName: 'B', themeId: 'mochi', mascot: 'mochi' },
    serverTime: '',
  });
  queryClient.setQueryData(qk.mine, [base]);
  vi.stubGlobal(
    'fetch',
    vi.fn((url: string, init: RequestInit) => handler(url, init)),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('optimistic create (TASK-01, NFR-PERF-04)', () => {
  it('shows the task synchronously with a pending marker, then reconciles', async () => {
    let resolve!: (r: Response) => void;
    handler = () => new Promise((r) => (resolve = r));
    const p = runTask({ kind: 'create', input: { id: id2, title: 'new', order: 'Zz' } });
    // Same tick: visible before the network answers.
    await Promise.resolve();
    expect(mine().map((t) => t.id)).toEqual([id2, base.id]);
    expect(mine()[0]!._pending).toBe(true);
    expect(mine()[0]!.ownerId).toBe(ME);
    resolve(
      json(
        { ...base, id: id2, title: 'new', order: 'Zz', updatedAt: '2026-11-15T01:00:00.000Z' },
        201,
      ),
    );
    await p;
    expect(mine()[0]!._pending).toBeUndefined();
    expect(mine()[0]!.updatedAt).toBe('2026-11-15T01:00:00.000Z');
  });

  it('rolls back after retries are exhausted (4xx: no retry)', async () => {
    handler = () => json({ error: { code: 'VALIDATION_ERROR', message: 'bad' } }, 400);
    await runTask({ kind: 'create', input: { id: id2, title: 'new', order: 'Zz' } });
    expect(mine().map((t) => t.id)).toEqual([base.id]);
  });
});

describe('optimistic update / rollback (TASK-03 AC3)', () => {
  it('reverts only the changed fields on failure', async () => {
    handler = () => json({ error: { code: 'FORBIDDEN', message: 'no' } }, 403);
    queryClient.setQueryData(qk.mine, [{ ...base, notes: 'keep me' }]);
    const p = runTask({ kind: 'update', id: base.id, patch: { title: 'renamed' } });
    await Promise.resolve();
    expect(mine()[0]!.title).toBe('renamed');
    await p;
    expect(mine()[0]!.title).toBe('existing');
    expect(mine()[0]!.notes).toBe('keep me');
    expect(mine()[0]!._pending).toBeUndefined();
  });

  it('completing sets completedAt locally', async () => {
    handler = (_u, init) => json({ ...base, ...JSON.parse(String(init.body)), completedAt: 'x' });
    const p = runTask({ kind: 'update', id: base.id, patch: { status: 'done' } });
    await Promise.resolve();
    expect(mine()[0]!.status).toBe('done');
    expect(mine()[0]!.completedAt).not.toBeNull();
    await p;
  });
});

describe('delete + undo (TASK-05)', () => {
  it('removes instantly; restore puts it back with the same order; requests run in order', async () => {
    const calls: string[] = [];
    handler = (url, init) => {
      calls.push(`${init.method} ${url}`);
      if (init.method === 'DELETE') return json({ id: base.id, deletedAt: 'x' });
      return json(base);
    };
    const d = runTask({ kind: 'delete', id: base.id });
    await Promise.resolve();
    expect(mine()).toHaveLength(0);
    const r = runTask({ kind: 'restore', id: base.id, task: base });
    await Promise.resolve();
    expect(mine().map((t) => t.order)).toEqual(['a0']);
    await Promise.all([d, r]);
    expect(calls).toEqual([`DELETE /api/tasks/${base.id}`, `POST /api/tasks/${base.id}/restore`]);
    expect(mine()).toHaveLength(1);
  });

  it('restores the task if the delete fails', async () => {
    handler = () => json({ error: { code: 'NOT_FOUND', message: 'gone' } }, 404);
    await runTask({ kind: 'delete', id: base.id });
    expect(mine().map((t) => t.id)).toEqual([base.id]);
  });
});

describe('offline queue (UX-05)', () => {
  it('pauses while offline and pushes in order when back online', async () => {
    const calls: string[] = [];
    let network = false;
    handler = (url, init) => {
      if (!network) throw new TypeError('Failed to fetch'); // what fetch does offline
      calls.push(`${init.method} ${url}`);
      return json(
        { ...base, id: url.includes(id2) || init.method === 'POST' ? id2 : base.id, title: 't' },
        201,
      );
    };
    onlineManager.setOnline(false);
    const a = runTask({ kind: 'create', input: { id: id2, title: 'offline one', order: 'Zz' } });
    const b = runTask({ kind: 'update', id: base.id, patch: { title: 'offline edit' } });
    await new Promise((r) => setTimeout(r, 20));
    expect(calls).toEqual([]);
    expect(mine().map((t) => t.title)).toEqual(['offline one', 'offline edit']);
    network = true;
    onlineManager.setOnline(true);
    await Promise.all([a, b]);
    expect(calls).toEqual(['POST /api/tasks', `PATCH /api/tasks/${base.id}`]);
  });
});

describe('mergeServerTasks', () => {
  it('keeps optimistic state for entities with pending mutations', async () => {
    handler = () => new Promise(() => undefined); // never resolves
    void runTask({ kind: 'update', id: base.id, patch: { title: 'local' } });
    void runTask({ kind: 'create', input: { id: id2, title: 'unsent', order: 'Zz' } });
    await Promise.resolve();
    const merged = mergeServerTasks(queryClient, [{ ...base, title: 'server' }]);
    expect(merged.map((t) => t.title).sort()).toEqual(['local', 'unsent']);
  });

  it('follows the server when nothing is pending', () => {
    const merged = mergeServerTasks(queryClient, [{ ...base, title: 'server' }]);
    expect(merged.map((t) => t.title)).toEqual(['server']);
  });
});
