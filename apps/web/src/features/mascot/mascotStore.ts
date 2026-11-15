import { create } from 'zustand';

export type MascotState =
  'idle' | 'perk' | 'happy' | 'hiss' | 'swat' | 'sleep' | 'wake' | 'jump' | 'celebrate' | 'loading';

export type MascotEvent = 'created' | 'completed' | 'deleted' | 'error' | 'allClear' | 'login';

/** Event → transient state + how long it shows (design.md §7.3, §8). */
const REACTIONS: Record<MascotEvent, { state: MascotState; ms: number; priority: number }> = {
  created: { state: 'perk', ms: 600, priority: 1 },
  completed: { state: 'happy', ms: 1200, priority: 2 },
  deleted: { state: 'swat', ms: 500, priority: 1 },
  error: { state: 'hiss', ms: 900, priority: 3 },
  allClear: { state: 'celebrate', ms: 1600, priority: 4 },
  login: { state: 'jump', ms: 800, priority: 4 },
};

interface MascotStore {
  state: MascotState;
  priority: number;
  emit: (event: MascotEvent) => void;
  sleep: () => void;
  wake: () => void;
}

let timer: ReturnType<typeof setTimeout> | undefined;

export const useMascotStore = create<MascotStore>((set, get) => ({
  state: 'idle',
  priority: 0,
  emit: (event) => {
    const r = REACTIONS[event];
    // Only one "look at me" reaction at a time; a stronger one may interrupt.
    if (get().priority > r.priority) return;
    clearTimeout(timer);
    set({ state: r.state, priority: r.priority });
    timer = setTimeout(() => set({ state: 'idle', priority: 0 }), r.ms);
  },
  sleep: () => {
    if (get().state === 'idle') set({ state: 'sleep', priority: 0 });
  },
  wake: () => {
    if (get().state !== 'sleep') return;
    clearTimeout(timer);
    set({ state: 'wake', priority: 0 });
    timer = setTimeout(() => set({ state: 'idle', priority: 0 }), 700);
  },
}));

export const mascotEmit = (event: MascotEvent) => useMascotStore.getState().emit(event);
