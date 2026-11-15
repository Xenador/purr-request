import { useCallback } from 'react';
import type { ThemeId } from '@purr/shared';
import { useMotionPrefs } from '../../motion/useMotionPrefs';
import { announce } from '../../stores/announceStore';
import { useMe } from '../auth/session';
import { useUpdatePreferences } from './prefs';
import { revealTheme } from './theme';

/** Switch (or toggle) my theme; persisted to the server and other devices (THEME-02). */
export function useSwitchTheme() {
  const me = useMe();
  const update = useUpdatePreferences();
  const { reduced } = useMotionPrefs();
  return useCallback(
    (to?: ThemeId, point?: { x: number; y: number }) => {
      if (!me) return;
      const next: ThemeId = to ?? (me.themeId === 'void' ? 'mochi' : 'void');
      if (next === me.themeId) return;
      revealTheme(next, () => void update({ themeId: next }), {
        x: point?.x,
        y: point?.y,
        reduced,
      });
      announce(`theme: ${next}`);
    },
    [me, update, reduced],
  );
}
