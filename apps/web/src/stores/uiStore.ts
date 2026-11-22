import { create } from 'zustand';
import type { TimeSlot } from '@purr/shared';

export type View = 'mine' | 'theirs' | 'done';
export const VIEW_ORDER: View[] = ['mine', 'theirs', 'done'];

interface UiState {
  view: View;
  /** +1 / -1: direction of the last view change (slide + parallax). */
  viewDir: number;
  search: string;
  focusedId: string | null;
  openTaskId: string | null;
  paletteOpen: boolean;
  settingsOpen: boolean;
  shortcutsOpen: boolean;
  syncOpen: boolean;
  logoutOpen: boolean;
  quickAddOpen: boolean; // mobile bottom sheet
  /** Full-screen focus overlay (FOCUS-01) and which desk it shows. */
  focusOpen: boolean;
  focusTab: 'mine' | 'partner';
  /** Completed cards that stay in To-Do while their celebration plays. */
  lingering: Record<string, true>;
  /** Partner tasks that just changed (glow). id → timestamp */
  partnerFlash: Record<string, number>;
  /** Own tasks whose save just failed (shake + red flash). */
  failedFlash: Record<string, number>;
  /** Dev-only slot override (VITE_ENABLE_DEV_TOOLS). */
  forcedSlot: TimeSlot | null;
  quickAddFocusTick: number;
  searchFocusTick: number;

  setView: (v: View) => void;
  setSearch: (s: string) => void;
  setFocused: (id: string | null) => void;
  openTask: (id: string | null) => void;
  set: (p: Partial<UiState>) => void;
  linger: (id: string, ms: number) => void;
  flashPartner: (id: string) => void;
  flashFailed: (id: string) => void;
  focusQuickAdd: () => void;
  focusSearch: () => void;
  reset: () => void;
}

const initial = {
  view: 'mine' as View,
  viewDir: 1,
  search: '',
  focusedId: null,
  openTaskId: null,
  paletteOpen: false,
  settingsOpen: false,
  shortcutsOpen: false,
  syncOpen: false,
  logoutOpen: false,
  quickAddOpen: false,
  focusOpen: false,
  focusTab: 'mine' as 'mine' | 'partner',
  lingering: {},
  partnerFlash: {},
  failedFlash: {},
  forcedSlot: null,
  quickAddFocusTick: 0,
  searchFocusTick: 0,
};

export const useUiStore = create<UiState>((set, get) => ({
  ...initial,
  setView: (view) => {
    const cur = get().view;
    if (cur === view) return;
    set({
      view,
      viewDir: VIEW_ORDER.indexOf(view) > VIEW_ORDER.indexOf(cur) ? 1 : -1,
      focusedId: null,
    });
  },
  setSearch: (search) => set({ search }),
  setFocused: (focusedId) => set({ focusedId }),
  openTask: (openTaskId) => set({ openTaskId }),
  set: (p) => set(p),
  linger: (id, ms) => {
    set((s) => ({ lingering: { ...s.lingering, [id]: true } }));
    setTimeout(() => {
      set((s) => {
        const { [id]: _gone, ...rest } = s.lingering;
        return { lingering: rest };
      });
    }, ms);
  },
  flashPartner: (id) => set((s) => ({ partnerFlash: { ...s.partnerFlash, [id]: Date.now() } })),
  flashFailed: (id) => set((s) => ({ failedFlash: { ...s.failedFlash, [id]: Date.now() } })),
  focusQuickAdd: () => set((s) => ({ view: 'mine', quickAddFocusTick: s.quickAddFocusTick + 1 })),
  focusSearch: () => set((s) => ({ searchFocusTick: s.searchFocusTick + 1 })),
  reset: () => set((s) => ({ ...initial, forcedSlot: s.forcedSlot })),
}));
