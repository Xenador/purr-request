import { useEffect } from 'react';
import { create } from 'zustand';
import { getSlot, msUntilNextSlot, TIME_SLOTS, type TimeSlot } from '@purr/shared';
import { useUiStore } from '../../stores/uiStore';

export const DEV_TOOLS = import.meta.env.VITE_ENABLE_DEV_TOOLS === 'true';

function queryOverride(): TimeSlot | null {
  if (!DEV_TOOLS || typeof window === 'undefined') return null;
  const q = new URLSearchParams(window.location.search).get('slot');
  return (TIME_SLOTS as readonly string[]).includes(q ?? '') ? (q as TimeSlot) : null;
}

// `?slot=night` (dev only) sticks for the session, even after navigating away from the URL.
const initialOverride = queryOverride();
if (initialOverride) useUiStore.setState({ forcedSlot: initialOverride });

const useClockStore = create<{ now: number }>(() => ({ now: Date.now() }));

/** Coarse app clock (<= 60 s resolution): enough for day rollovers (FOCUS-04). */
export const useClockNow = () => useClockStore((s) => s.now);

/**
 * The one slot clock (mount once, at the root). Schedules a timer for the next
 * boundary and re-checks on visibility/focus and at least every 60 s, so it
 * recovers from device sleep and timer throttling (WALL-02 AC3).
 */
export function useSlotClock() {
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const tick = () => useClockStore.setState({ now: Date.now() });
    const schedule = () => {
      clearTimeout(t);
      t = setTimeout(
        () => {
          tick();
          schedule();
        },
        Math.min(msUntilNextSlot(new Date()) + 50, 60_000),
      );
    };
    const onVisible = () => {
      if (document.visibilityState === 'visible') {
        tick();
        schedule();
      }
    };
    schedule();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      clearTimeout(t);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, []);

  const slot = useTimeSlot();
  useEffect(() => {
    document.documentElement.dataset.slot = slot;
  }, [slot]);
}

/** Current time slot (device local time; dev override when enabled). */
export function useTimeSlot(): TimeSlot {
  const now = useClockStore((s) => s.now);
  const forced = useUiStore((s) => s.forcedSlot);
  return (DEV_TOOLS && forced) || getSlot(new Date(now));
}

export function msToNextSlot(): number {
  return msUntilNextSlot(new Date(useClockStore.getState().now));
}
