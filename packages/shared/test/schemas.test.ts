import { describe, expect, it } from 'vitest';
import {
  ApiErrorBodySchema,
  BootstrapSchema,
  LoginSchema,
  PreferencesPatchSchema,
  ServerEventSchema,
  TaskCreateSchema,
  TaskPatchSchema,
  TaskSchema,
} from '../src/index.js';

const id = '019a8a3e-7c2b-7c00-8a00-000000000001';

const task = {
  id,
  ownerId: 'u1',
  title: 'fix flaky test',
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

describe('TaskCreateSchema', () => {
  it('accepts a minimal task and trims the title', () => {
    const r = TaskCreateSchema.parse({ id, title: '  hi  ', order: 'a0' });
    expect(r.title).toBe('hi');
  });

  it.each([
    ['empty title', { id, title: '', order: 'a0' }],
    ['whitespace title', { id, title: '   ', order: 'a0' }],
    ['title too long', { id, title: 'x'.repeat(201), order: 'a0' }],
    ['bad id', { id: 'nope', title: 'x', order: 'a0' }],
    ['missing order', { id, title: 'x' }],
    ['bad order', { id, title: 'x', order: 'a 0' }],
    ['notes too long', { id, title: 'x', order: 'a0', notes: 'n'.repeat(5001) }],
    ['too many tags', { id, title: 'x', order: 'a0', tags: ['a', 'b', 'c', 'd', 'e', 'f'] }],
    ['duplicate tags', { id, title: 'x', order: 'a0', tags: ['a', 'a'] }],
    ['bad tag chars', { id, title: 'x', order: 'a0', tags: ['no spaces'] }],
    ['tag too long', { id, title: 'x', order: 'a0', tags: ['t'.repeat(21)] }],
    ['bad priority', { id, title: 'x', order: 'a0', priority: 'urgent' }],
    ['bad status', { id, title: 'x', order: 'a0', status: 'blocked' }],
    ['bad dueAt format', { id, title: 'x', order: 'a0', dueAt: '15/11/2026' }],
    ['impossible dueAt', { id, title: 'x', order: 'a0', dueAt: '2026-02-30' }],
    ['unknown field', { id, title: 'x', order: 'a0', ownerId: 'hack' }],
    [
      'too many checklist items',
      {
        id,
        title: 'x',
        order: 'a0',
        checklist: Array.from({ length: 21 }, (_, i) => ({ id: `${i}`, text: 't', done: false })),
      },
    ],
  ])('rejects %s', (_name, input) => {
    expect(TaskCreateSchema.safeParse(input).success).toBe(false);
  });

  it('lowercases tags and accepts all fields', () => {
    const r = TaskCreateSchema.parse({
      id,
      title: 'x',
      order: 'a0',
      tags: ['CI', 'back-end'],
      priority: 'zoomies',
      status: 'doing',
      dueAt: '2026-11-16',
      notes: '**bold**',
      checklist: [{ id: 'c1', text: 'step', done: false }],
    });
    expect(r.tags).toEqual(['ci', 'back-end']);
  });

  it('accepts a null dueAt', () => {
    expect(TaskCreateSchema.parse({ id, title: 'x', order: 'a0', dueAt: null }).dueAt).toBeNull();
  });
});

describe('TaskPatchSchema', () => {
  it('accepts a partial patch', () => {
    expect(TaskPatchSchema.parse({ status: 'done' })).toEqual({ status: 'done' });
  });
  it('rejects an empty patch', () => {
    expect(TaskPatchSchema.safeParse({}).success).toBe(false);
    expect(TaskPatchSchema.safeParse({ baseUpdatedAt: 'x' }).success).toBe(false);
  });
  it('rejects unknown fields', () => {
    expect(TaskPatchSchema.safeParse({ ownerId: 'x' }).success).toBe(false);
  });
});

describe('other schemas', () => {
  it('TaskSchema parses a full task', () => {
    expect(TaskSchema.parse(task)).toEqual(task);
  });

  it('LoginSchema normalises username', () => {
    expect(LoginSchema.parse({ username: ' User-A ', password: 'p' }).username).toBe('user-a');
    expect(LoginSchema.safeParse({ username: 'a', password: '' }).success).toBe(false);
  });

  it('PreferencesPatchSchema', () => {
    expect(PreferencesPatchSchema.parse({ themeId: 'mochi' })).toEqual({ themeId: 'mochi' });
    expect(PreferencesPatchSchema.parse({ preferences: { sound: true } })).toEqual({
      preferences: { sound: true },
    });
    expect(PreferencesPatchSchema.safeParse({ themeId: 'neon' }).success).toBe(false);
    expect(PreferencesPatchSchema.safeParse({ preferences: { volume: 3 } }).success).toBe(false);
  });

  it('BootstrapSchema', () => {
    const b = {
      me: {
        id: 'u1',
        username: 'user-a',
        displayName: 'User A',
        themeId: 'void',
        mascot: 'byte',
        preferences: { sound: false, wallpaperMotion: 'auto', reducedMotion: 'system' },
        focusTargetMin: 240,
      },
      partner: {
        id: 'u2',
        displayName: 'User B',
        themeId: 'mochi',
        mascot: 'mochi',
        focusTargetMin: 120,
      },
      tasks: { mine: [task], partner: [] },
      focus: { mine: [], partner: [] },
      serverTime: new Date().toISOString(),
    };
    expect(BootstrapSchema.parse(b)).toEqual(b);
  });

  it('ServerEventSchema', () => {
    expect(ServerEventSchema.parse({ type: 'task.deleted', ownerId: 'u', id }).type).toBe(
      'task.deleted',
    );
    expect(ServerEventSchema.parse({ type: 'task.upserted', ownerId: 'u', task }).type).toBe(
      'task.upserted',
    );
    expect(ServerEventSchema.safeParse({ type: 'nope' }).success).toBe(false);
  });

  it('ApiErrorBodySchema', () => {
    expect(
      ApiErrorBodySchema.safeParse({
        error: { code: 'RATE_LIMITED', message: 'x', retryAfterSec: 60 },
      }).success,
    ).toBe(true);
    expect(ApiErrorBodySchema.safeParse({ error: { code: 'TEAPOT', message: 'x' } }).success).toBe(
      false,
    );
  });
});
