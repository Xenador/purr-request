import { THEME_IDS, type ThemeId } from '@purr/shared';

/** localStorage keys read by the inline theme-boot script (architecture.md §6.3). */
const KEYS = { theme: 'purr.theme', authed: 'purr.authed' } as const;

function get(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function set(key: string, value: string | null) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, value);
  } catch {
    /* storage unavailable (private mode) — the app still works, just without instant boot */
  }
}

export const storage = {
  getTheme(): ThemeId | null {
    const t = get(KEYS.theme);
    return (THEME_IDS as readonly string[]).includes(t ?? '') ? (t as ThemeId) : null;
  },
  setTheme: (t: ThemeId) => set(KEYS.theme, t),
  /** The signed-in user's id (also part of the cache buster), or null. */
  getAuthedUser: () => get(KEYS.authed),
  setAuthedUser: (id: string | null) => set(KEYS.authed, id),
};
