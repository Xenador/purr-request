import { MAX_TAGS, PRIORITIES, TAG_MAX, TAG_PATTERN, type Priority } from '@purr/shared';
import { resolveDueWord } from './dates';

export type Token =
  | { kind: 'text'; text: string }
  | { kind: 'tag'; text: string; value: string }
  | { kind: 'priority'; text: string; value: Priority }
  | { kind: 'due'; text: string; value: string };

export interface ParsedQuickAdd {
  title: string;
  tags: string[];
  priority: Priority | undefined;
  dueAt: string | undefined;
  tokens: Token[];
}

const TOKEN_RE = /(^|\s)([#!@])([\w-]+)(?=\s|$)/g;

/**
 * Parse inline syntax (TASK-01 AC5): `#tag`, `!high` / `!zoomies`, `@today` /
 * `@tomorrow` / `@mon`. Recognised tokens are removed from the title; the
 * token list keeps the original text for live highlighting.
 */
export function parseQuickAdd(input: string, now = new Date()): ParsedQuickAdd {
  const tags: string[] = [];
  let priority: Priority | undefined;
  let dueAt: string | undefined;
  const tokens: Token[] = [];
  const titleParts: string[] = [];
  let last = 0;

  for (const m of input.matchAll(TOKEN_RE)) {
    const lead = m[1] ?? '';
    const sigil = m[2] as '#' | '!' | '@';
    const word = m[3] ?? '';
    const start = (m.index ?? 0) + lead.length;
    const raw = `${sigil}${word}`;
    let token: Token | undefined;

    if (sigil === '#') {
      const tag = word.toLowerCase();
      if (TAG_PATTERN.test(tag) && tag.length <= TAG_MAX && tags.length < MAX_TAGS) {
        if (!tags.includes(tag)) tags.push(tag);
        token = { kind: 'tag', text: raw, value: tag };
      }
    } else if (sigil === '!') {
      const p = word.toLowerCase() === 'urgent' ? 'zoomies' : word.toLowerCase();
      if ((PRIORITIES as readonly string[]).includes(p)) {
        priority = p as Priority;
        token = { kind: 'priority', text: raw, value: priority };
      }
    } else {
      const d = resolveDueWord(word, now);
      if (d) {
        dueAt = d;
        token = { kind: 'due', text: raw, value: d };
      }
    }

    if (token) {
      if (start > last) {
        const text = input.slice(last, start);
        tokens.push({ kind: 'text', text });
        titleParts.push(text);
      }
      tokens.push(token);
      last = start + raw.length;
    }
  }
  if (last < input.length) {
    const text = input.slice(last);
    tokens.push({ kind: 'text', text });
    titleParts.push(text);
  }

  return {
    title: titleParts.join('').replace(/\s+/g, ' ').trim(),
    tags,
    priority,
    dueAt,
    tokens,
  };
}
