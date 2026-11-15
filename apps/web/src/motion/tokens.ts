/** Motion tokens (design.md §7.1). Durations in seconds for Motion, ms where noted. */
export const dur = {
  instant: 0.09,
  fast: 0.16,
  base: 0.24,
  slow: 0.4,
  scenic: 0.8,
  wallpaper: 2,
} as const;

export const durMs = {
  instant: 90,
  fast: 160,
  base: 240,
  slow: 400,
  scenic: 800,
  wallpaper: 2000,
  /** Reduced-motion fades are capped at 150 ms (UX-02). */
  reducedFade: 150,
  /** How long a completed card lingers in To-Do before gliding to Done. */
  completeLinger: 650,
  typeChar: 60,
} as const;

export const ease = {
  standard: [0.2, 0, 0, 1],
  emphasized: [0.3, 0, 0, 1],
  exit: [0.4, 0, 1, 1],
} as const satisfies Record<string, readonly [number, number, number, number]>;

export const spring = {
  snappy: { type: 'spring', stiffness: 500, damping: 30 },
  bouncy: { type: 'spring', stiffness: 300, damping: 15 },
  gentle: { type: 'spring', stiffness: 120, damping: 20 },
} as const;

export const stagger = { list: 0.03, max: 8 } as const;

/** Stagger delay for list item i (30 ms each, capped at 8 items). */
export const staggerDelay = (i: number) => Math.min(i, stagger.max) * stagger.list;
