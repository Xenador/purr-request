import { useMemo } from 'react';
import { skipToken, useQuery } from '@tanstack/react-query';
import type { Task } from '@purr/shared';
import { qk } from '../../app/queryKeys';
import { compareOrder } from '../../lib/order';
import type { LocalTask } from './cache';
import { matchesFilter, parseFilter, type Filter } from './filter';

/** Cache-only reads: lists are seeded by bootstrap/login and kept fresh by mutations + SSE. */
export function useMineTasks(): LocalTask[] | undefined {
  return useQuery({ queryKey: qk.mine, queryFn: skipToken, staleTime: Infinity }).data as
    LocalTask[] | undefined;
}

export function usePartnerTasks(): Task[] | undefined {
  return useQuery({ queryKey: qk.partner, queryFn: skipToken, staleTime: Infinity }).data as
    Task[] | undefined;
}

export interface Sections<T> {
  todo: T[];
  done: T[];
  filter: Filter;
  total: number;
}

/** Split a list into To-Do (by order) and Done (latest first), applying the search filter. */
export function useSections<T extends Task>(
  tasks: T[] | undefined,
  search: string,
  lingering: Record<string, true> = {},
): Sections<T> {
  return useMemo(() => {
    const filter = parseFilter(search);
    const list = (tasks ?? []).filter((t) => matchesFilter(t, filter));
    const todo: T[] = [];
    const done: T[] = [];
    for (const t of list) {
      if (t.status !== 'done' || lingering[t.id]) todo.push(t);
      else done.push(t);
    }
    todo.sort(compareOrder);
    done.sort(
      (a, b) => (b.completedAt ?? '').localeCompare(a.completedAt ?? '') || compareOrder(a, b),
    );
    return { todo, done, filter, total: tasks?.length ?? 0 };
  }, [tasks, search, lingering]);
}
