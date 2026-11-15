import { addDays, nextDay, parseISO, type Day } from 'date-fns';

/** Local calendar date as YYYY-MM-DD. */
const pad = (n: number) => String(n).padStart(2, '0');
// Hand-rolled (not date-fns `format`, which pulls in a whole locale).
export const toDateKey = (d: Date): string =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;

const shortDate = new Intl.DateTimeFormat('en', { month: 'short', day: 'numeric' });
const shortDateYear = new Intl.DateTimeFormat('en', {
  month: 'short',
  day: 'numeric',
  year: 'numeric',
});

export const todayKey = (now = new Date()) => toDateKey(now);

export type DueState = 'overdue' | 'today' | 'tomorrow' | 'upcoming' | null;

export function dueState(dueAt: string | null, now = new Date()): DueState {
  if (!dueAt) return null;
  const today = toDateKey(now);
  if (dueAt < today) return 'overdue';
  if (dueAt === today) return 'today';
  if (dueAt === toDateKey(addDays(now, 1))) return 'tomorrow';
  return 'upcoming';
}

export function dueLabel(dueAt: string, now = new Date()): string {
  const s = dueState(dueAt, now);
  if (s === 'today') return 'today';
  if (s === 'tomorrow') return 'tomorrow';
  if (s === 'overdue') return 'overdue';
  const d = parseISO(dueAt);
  return (d.getFullYear() === now.getFullYear() ? shortDate : shortDateYear).format(d);
}

const WEEKDAYS: Record<string, Day> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };

/** Resolves `today`, `tomorrow`, `tmr`, weekday names (`mon`…) or `YYYY-MM-DD`. */
export function resolveDueWord(word: string, now = new Date()): string | null {
  const w = word.toLowerCase();
  if (w === 'today') return toDateKey(now);
  if (w === 'tomorrow' || w === 'tmr' || w === 'tmrw') return toDateKey(addDays(now, 1));
  const day = WEEKDAYS[w.slice(0, 3)];
  if (day !== undefined && /^(sun|mon|tue|wed|thu|fri|sat)[a-z]*$/.test(w)) {
    return toDateKey(nextDay(now, day));
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(w) && !Number.isNaN(parseISO(w).getTime())) return w;
  return null;
}
