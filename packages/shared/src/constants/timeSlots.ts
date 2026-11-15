/**
 * Time-of-day slots (live-wallpapers.md §2). Boundaries live ONLY here:
 * change SLOT_START_HOURS to move them; nothing else needs to change.
 */
export const TIME_SLOTS = ['morning', 'afternoon', 'evening', 'night'] as const;
export type TimeSlot = (typeof TIME_SLOTS)[number];

/** Local hour (0–23) at which each slot starts. */
export const SLOT_START_HOURS: Record<TimeSlot, number> = {
  morning: 5,
  afternoon: 12,
  evening: 17,
  night: 20,
};

const ORDERED: readonly TimeSlot[] = [...TIME_SLOTS].sort(
  (a, b) => SLOT_START_HOURS[a] - SLOT_START_HOURS[b],
);

/** Slot for a date, using the device's local time. */
export function getSlot(date: Date): TimeSlot {
  const hour = date.getHours();
  // Before the earliest start we are still in the latest slot (wraps past midnight).
  let current = ORDERED[ORDERED.length - 1] as TimeSlot;
  for (const slot of ORDERED) {
    if (hour >= SLOT_START_HOURS[slot]) current = slot;
  }
  return current;
}

/** The slot that follows `slot`. */
export function nextSlot(slot: TimeSlot): TimeSlot {
  const i = ORDERED.indexOf(slot);
  return ORDERED[(i + 1) % ORDERED.length] as TimeSlot;
}

/** Date of the next slot boundary strictly after `date` (local time). */
export function nextBoundary(date: Date): Date {
  const upcoming = nextSlot(getSlot(date));
  const d = new Date(date);
  d.setHours(SLOT_START_HOURS[upcoming], 0, 0, 0);
  if (d.getTime() <= date.getTime()) d.setDate(d.getDate() + 1);
  return d;
}

/** Milliseconds until the next slot boundary. */
export function msUntilNextSlot(date: Date): number {
  return nextBoundary(date).getTime() - date.getTime();
}
