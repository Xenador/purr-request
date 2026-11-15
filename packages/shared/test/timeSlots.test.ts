import { describe, expect, it } from 'vitest';
import {
  getSlot,
  msUntilNextSlot,
  nextBoundary,
  nextSlot,
  type TimeSlot,
} from '../src/constants/timeSlots.js';

const at = (h: number, m = 0, s = 0) => new Date(2026, 10, 15, h, m, s, 0);

describe('getSlot', () => {
  const expected: Record<number, TimeSlot> = {};
  for (let h = 0; h < 24; h++) {
    expected[h] =
      h >= 20 || h < 5 ? 'night' : h >= 17 ? 'evening' : h >= 12 ? 'afternoon' : 'morning';
  }

  it.each(Object.entries(expected))('hour %s → %s', (h, slot) => {
    expect(getSlot(at(Number(h)))).toBe(slot);
    expect(getSlot(at(Number(h), 59, 59))).toBe(slot);
  });

  it('handles exact boundaries', () => {
    expect(getSlot(at(4, 59, 59))).toBe('night');
    expect(getSlot(at(5))).toBe('morning');
    expect(getSlot(at(11, 59, 59))).toBe('morning');
    expect(getSlot(at(12))).toBe('afternoon');
    expect(getSlot(at(16, 59, 59))).toBe('afternoon');
    expect(getSlot(at(17))).toBe('evening');
    expect(getSlot(at(19, 59, 59))).toBe('evening');
    expect(getSlot(at(20))).toBe('night');
  });
});

describe('nextSlot / nextBoundary', () => {
  it('cycles through slots', () => {
    expect(nextSlot('morning')).toBe('afternoon');
    expect(nextSlot('afternoon')).toBe('evening');
    expect(nextSlot('evening')).toBe('night');
    expect(nextSlot('night')).toBe('morning');
  });

  it('finds the next boundary the same day', () => {
    expect(nextBoundary(at(9, 30))).toEqual(at(12));
    expect(nextBoundary(at(17))).toEqual(at(20));
  });

  it('wraps past midnight for night', () => {
    const b = nextBoundary(at(22));
    expect(b.getDate()).toBe(16);
    expect(b.getHours()).toBe(5);
    expect(nextBoundary(at(2))).toEqual(at(5));
  });

  it('msUntilNextSlot', () => {
    expect(msUntilNextSlot(at(11, 59))).toBe(60_000);
    expect(msUntilNextSlot(at(4, 59, 59))).toBe(1000);
  });
});
