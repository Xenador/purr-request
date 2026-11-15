import { useEffect } from 'react';
import { useMascotStore } from './mascotStore';

const IDLE_MS = 60_000;

/** Falls asleep after 60 s without input; wakes with a stretch (UX-08). */
export function useMascotIdle() {
  useEffect(() => {
    let t: ReturnType<typeof setTimeout>;
    const { sleep, wake } = useMascotStore.getState();
    const arm = () => {
      clearTimeout(t);
      t = setTimeout(sleep, IDLE_MS);
    };
    const onInput = () => {
      wake();
      arm();
    };
    const events = ['pointerdown', 'keydown', 'wheel', 'touchstart'] as const;
    for (const e of events) window.addEventListener(e, onInput, { passive: true });
    arm();
    return () => {
      clearTimeout(t);
      for (const e of events) window.removeEventListener(e, onInput);
    };
  }, []);
}
