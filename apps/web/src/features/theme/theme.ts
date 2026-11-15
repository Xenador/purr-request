import { useEffect } from 'react';
import { flushSync } from 'react-dom';
import { create } from 'zustand';
import type { ThemeId } from '@purr/shared';
import { storage } from '../../lib/storage';
import { useMe } from '../auth/session';

/** Theme previewed on the login screen after picking a cat (UI state only). */
export const useLoginThemeStore = create<{ preview: ThemeId | null }>(() => ({ preview: null }));

/** The theme applied to the page: the user's saved theme, or the login preview. */
export function useActiveTheme(): ThemeId {
  const me = useMe();
  const preview = useLoginThemeStore((s) => s.preview);
  return me?.themeId ?? preview ?? storage.getTheme() ?? 'void';
}

/** Keep <html data-theme> + localStorage in sync (THEME-01; boot script reads it). */
export function useThemeSync() {
  const theme = useActiveTheme();
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
    storage.setTheme(theme);
  }, [theme]);
}

const VT_DURATION = 500;

/**
 * Apply a theme change with a circular reveal from the click point (THEME-02),
 * or a 150 ms crossfade under reduced motion / without View Transitions.
 */
export function revealTheme(
  next: ThemeId,
  apply: () => void,
  opts: { x?: number | undefined; y?: number | undefined; reduced: boolean },
) {
  const root = document.documentElement;
  const doc = document as Document & {
    startViewTransition?: (cb: () => void) => { ready: Promise<void>; finished: Promise<void> };
  };
  const commit = () => {
    flushSync(apply);
    root.dataset.theme = next;
  };
  if (!doc.startViewTransition) {
    commit();
    return;
  }
  if (opts.reduced) {
    doc.startViewTransition(commit);
    return;
  }
  const x = opts.x ?? window.innerWidth - 40;
  const y = opts.y ?? 40;
  const r = Math.hypot(Math.max(x, window.innerWidth - x), Math.max(y, window.innerHeight - y));
  root.dataset.vt = 'reveal';
  const vt = doc.startViewTransition(commit);
  void vt.ready
    .then(() => {
      root.animate(
        { clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        {
          duration: VT_DURATION,
          easing: 'cubic-bezier(0.3, 0, 0, 1)',
          pseudoElement: '::view-transition-new(root)',
        },
      );
    })
    .catch(() => undefined);
  void vt.finished.finally(() => {
    delete root.dataset.vt;
  });
}
