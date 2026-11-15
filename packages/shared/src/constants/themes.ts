export const THEME_IDS = ['void', 'mochi'] as const;
export type ThemeId = (typeof THEME_IDS)[number];

export const MASCOTS = ['byte', 'mochi'] as const;
export type Mascot = (typeof MASCOTS)[number];

/** Default mascot for each theme (a user's mascot follows their theme unless set). */
export const THEME_MASCOT: Record<ThemeId, Mascot> = { void: 'byte', mochi: 'mochi' };
