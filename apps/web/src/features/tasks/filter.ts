import { PRIORITIES, STATUSES, type Priority, type Status, type Task } from '@purr/shared';

export interface Filter {
  text: string;
  tags: string[];
  priorities: Priority[];
  statuses: Status[];
  /** Raw tokens, for removable chips. */
  chips: { raw: string; label: string }[];
}

const TOKEN = /(^|\s)(#[\w-]+|![\w-]+|is:[\w-]+)(?=\s|$)/g;

/**
 * Search syntax (TASK-07): free text plus `#tag`, `!high`, `is:done` filters,
 * shown as removable syntax-token chips.
 */
export function parseFilter(input: string): Filter {
  const f: Filter = { text: '', tags: [], priorities: [], statuses: [], chips: [] };
  const rest = input.replace(TOKEN, (whole, lead: string, tok: string) => {
    const t = tok.toLowerCase();
    if (t.startsWith('#')) {
      f.tags.push(t.slice(1));
    } else if (t.startsWith('!') && (PRIORITIES as readonly string[]).includes(t.slice(1))) {
      f.priorities.push(t.slice(1) as Priority);
    } else if (t.startsWith('is:') && (STATUSES as readonly string[]).includes(t.slice(3))) {
      f.statuses.push(t.slice(3) as Status);
    } else {
      return whole;
    }
    f.chips.push({ raw: tok, label: t });
    return lead;
  });
  f.text = rest.replace(/\s+/g, ' ').trim().toLowerCase();
  return f;
}

export function isEmptyFilter(f: Filter) {
  return !f.text && !f.tags.length && !f.priorities.length && !f.statuses.length;
}

export function matchesFilter(t: Task, f: Filter): boolean {
  if (f.statuses.length && !f.statuses.includes(t.status)) return false;
  if (f.priorities.length && !f.priorities.includes(t.priority)) return false;
  if (f.tags.length && !f.tags.every((tag) => t.tags.includes(tag))) return false;
  if (f.text) {
    const hay = `${t.title}\n${t.notes}\n${t.tags.join(' ')}`.toLowerCase();
    if (!hay.includes(f.text)) return false;
  }
  return true;
}

export function removeChip(input: string, raw: string): string {
  return input
    .split(/\s+/)
    .filter((w) => w !== raw)
    .join(' ')
    .trim();
}
