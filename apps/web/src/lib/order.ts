import { generateKeyBetween } from 'fractional-indexing';

/** Ascending by fractional key, ties broken by id (stable across clients). */
export function compareOrder(a: { order: string; id: string }, b: { order: string; id: string }) {
  if (a.order < b.order) return -1;
  if (a.order > b.order) return 1;
  return a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/** Key that sorts before `first` (new tasks go on top). */
export function keyBefore(first: string | undefined): string {
  return generateKeyBetween(null, first ?? null);
}

/** Key for moving an item into position `to` within `sorted` (which still contains it at `from`). */
export function keyForMove(sorted: readonly { order: string }[], from: number, to: number): string {
  const without = sorted.filter((_, i) => i !== from);
  const before = without[to - 1]?.order ?? null;
  const after = without[to]?.order ?? null;
  // Guard against equal neighbours (possible after concurrent inserts on two devices).
  if (before !== null && after !== null && before >= after) return generateKeyBetween(before, null);
  return generateKeyBetween(before, after);
}
