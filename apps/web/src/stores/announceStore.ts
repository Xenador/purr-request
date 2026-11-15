import { create } from 'zustand';

/** Polite screen-reader announcements (design.md §10, NFR-A11Y-03). */
export const useAnnounceStore = create<{ message: string; n: number }>(() => ({
  message: '',
  n: 0,
}));

export function announce(message: string) {
  // Toggle the counter so repeated identical messages are re-announced.
  useAnnounceStore.setState((s) => ({ message, n: s.n + 1 }));
}
