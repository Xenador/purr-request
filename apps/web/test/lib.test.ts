import { describe, expect, it } from 'vitest';
import { parseQuickAdd } from '../src/lib/quick-add';
import { dueState, resolveDueWord, toDateKey } from '../src/lib/dates';
import { compareOrder, keyBefore, keyForMove } from '../src/lib/order';
import { matchesFilter, parseFilter, removeChip } from '../src/features/tasks/filter';
import type { Task } from '@purr/shared';

const NOW = new Date(2026, 10, 15, 10, 0, 0); // Sun 15 Nov 2026

describe('parseQuickAdd (TASK-01 AC5)', () => {
  it('extracts tags, priority and due date and strips them from the title', () => {
    const p = parseQuickAdd('buy treats #life !high @tomorrow', NOW);
    expect(p.title).toBe('buy treats');
    expect(p.tags).toEqual(['life']);
    expect(p.priority).toBe('high');
    expect(p.dueAt).toBe('2026-11-16');
  });

  it('supports zoomies, urgent alias, weekdays and today', () => {
    expect(parseQuickAdd('x !zoomies', NOW).priority).toBe('zoomies');
    expect(parseQuickAdd('x !urgent', NOW).priority).toBe('zoomies');
    expect(parseQuickAdd('x @mon', NOW).dueAt).toBe('2026-11-16');
    expect(parseQuickAdd('x @friday', NOW).dueAt).toBe('2026-11-20');
    expect(parseQuickAdd('x @today', NOW).dueAt).toBe('2026-11-15');
  });

  it('leaves unknown tokens and mid-word symbols in the title', () => {
    const p = parseQuickAdd('email foo@bar.com about issue#4 !meh @someday', NOW);
    expect(p.title).toBe('email foo@bar.com about issue#4 !meh @someday');
    expect(p.tags).toEqual([]);
    expect(p.priority).toBeUndefined();
    expect(p.dueAt).toBeUndefined();
  });

  it('caps tags at 5 and dedupes', () => {
    const p = parseQuickAdd('t #a #b #a #c #d #e #f', NOW);
    expect(p.tags).toEqual(['a', 'b', 'c', 'd', 'e']);
  });

  it('keeps token text for highlighting', () => {
    const p = parseQuickAdd('fix #ci now', NOW);
    expect(p.tokens.map((t) => t.kind)).toEqual(['text', 'tag', 'text']);
    expect(p.tokens.map((t) => t.text).join('')).toBe('fix #ci now');
  });

  it('a title of only tokens is empty (rejected by quick-add)', () => {
    expect(parseQuickAdd('#a !high', NOW).title).toBe('');
  });
});

describe('dates', () => {
  it('resolves words', () => {
    expect(resolveDueWord('tmr', NOW)).toBe('2026-11-16');
    expect(resolveDueWord('2026-12-01', NOW)).toBe('2026-12-01');
    expect(resolveDueWord('nope', NOW)).toBeNull();
  });
  it('due states', () => {
    expect(dueState('2026-11-14', NOW)).toBe('overdue');
    expect(dueState(toDateKey(NOW), NOW)).toBe('today');
    expect(dueState('2026-11-16', NOW)).toBe('tomorrow');
    expect(dueState('2026-12-16', NOW)).toBe('upcoming');
    expect(dueState(null, NOW)).toBeNull();
  });
});

describe('fractional order (TASK-06)', () => {
  it('new tasks go before the first', () => {
    const a = keyBefore(undefined);
    const b = keyBefore(a);
    expect(b < a).toBe(true);
  });
  it('moves between neighbours', () => {
    const list = [{ order: 'a0' }, { order: 'a1' }, { order: 'a2' }, { order: 'a3' }];
    const k = keyForMove(list, 0, 2); // move first to index 2 → between a2 and a3
    expect(k > 'a2' && k < 'a3').toBe(true);
    const top = keyForMove(list, 3, 0);
    expect(top < 'a0').toBe(true);
    const bottom = keyForMove(list, 0, 3);
    expect(bottom > 'a3').toBe(true);
  });
  it('compareOrder breaks ties by id', () => {
    expect(compareOrder({ order: 'a0', id: 'b' }, { order: 'a0', id: 'a' })).toBe(1);
  });
});

describe('search filter (TASK-07)', () => {
  const t = (o: Partial<Task>): Task => ({
    id: '1',
    ownerId: 'u',
    title: 'Fix flaky test',
    notes: 'in auth suite',
    status: 'todo',
    priority: 'high',
    tags: ['ci'],
    dueAt: null,
    order: 'a0',
    checklist: [],
    completedAt: null,
    deletedAt: null,
    createdAt: '',
    updatedAt: '',
    ...o,
  });

  it('parses chips and text', () => {
    const f = parseFilter('flaky #ci !high is:todo');
    expect(f).toMatchObject({
      text: 'flaky',
      tags: ['ci'],
      priorities: ['high'],
      statuses: ['todo'],
    });
    expect(f.chips.map((c) => c.raw)).toEqual(['#ci', '!high', 'is:todo']);
  });

  it('matches', () => {
    expect(matchesFilter(t({}), parseFilter('auth'))).toBe(true);
    expect(matchesFilter(t({}), parseFilter('#ci !high'))).toBe(true);
    expect(matchesFilter(t({}), parseFilter('is:done'))).toBe(false);
    expect(matchesFilter(t({}), parseFilter('#backend'))).toBe(false);
  });

  it('removes a chip', () => {
    expect(removeChip('flaky #ci !high', '#ci')).toBe('flaky !high');
  });

  it('filters 1,000 tasks in under 50 ms (TASK-07 AC1)', () => {
    const many = Array.from({ length: 1000 }, (_, i) =>
      t({ id: String(i), title: `task ${i}`, tags: [`t${i % 7}`] }),
    );
    const start = performance.now();
    const f = parseFilter('task 9 #t2');
    many.filter((x) => matchesFilter(x, f));
    expect(performance.now() - start).toBeLessThan(50);
  });
});
