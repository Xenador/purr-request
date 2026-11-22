import { useEffect } from 'react';
import { naturalEndAt } from '@purr/shared';
import { runFocus } from '../../app/queryClient';
import { useMotionPrefs } from '../../motion/useMotionPrefs';
import { announce } from '../../stores/announceStore';
import { useMe } from '../auth/session';
import { mascotEmit } from '../mascot/mascotStore';
import { partyRain } from '../tasks/particles';
import { playSound } from '../theme/sound';
import { useMyFocus } from './hooks';

/** Finished longer ago than this (e.g. the app was closed): complete silently. */
const CELEBRATE_WITHIN_MS = 60_000;

function celebrate(presetMin: number, name: string, reduced: boolean) {
  playSound('focusDone'); // audible even from another tab: the point of a focus timer
  mascotEmit('allClear');
  announce('focus session complete. good job!');
  const label = presetMin >= 60 ? `${presetMin / 60} h` : `${presetMin} min`;
  void import('sonner').then(({ toast }) =>
    toast.success(`good job, ${name.toLowerCase()}! ${label} of deep focus 🐾`, {
      id: 'focus-done',
      duration: 6000,
    }),
  );
  if (reduced) return;
  // Party paper falls when the user can see it: now, or when they come back to the tab.
  if (document.visibilityState === 'visible') {
    void partyRain();
    return;
  }
  const onVisible = () => {
    if (document.visibilityState !== 'visible') return;
    document.removeEventListener('visibilitychange', onVisible);
    void partyRain();
  };
  document.addEventListener('visibilitychange', onVisible);
}

/**
 * Mounted once in the shell, so a session completes even with the overlay closed (FOCUS-03).
 * At the natural end it sends `complete` (at = the exact end, not "now") and celebrates.
 */
export function useFocusCompletion() {
  const mine = useMyFocus();
  const me = useMe();
  const { reduced } = useMotionPrefs();
  const running = mine.findLast((s) => s.status === 'running');
  const id = running?.id;
  const end = running ? naturalEndAt(running) : 0;
  const presetMin = running?.presetMin ?? 0;
  const name = me?.displayName ?? '';

  useEffect(() => {
    if (!id) return;
    const fire = () => {
      void runFocus({ kind: 'action', id, action: 'complete', at: new Date(end).toISOString() });
      if (Date.now() - end < CELEBRATE_WITHIN_MS) celebrate(presetMin, name, reduced);
    };
    const delay = end - Date.now();
    if (delay <= 0) {
      fire();
      return;
    }
    const t = setTimeout(fire, delay);
    return () => clearTimeout(t);
  }, [id, end, presetMin, name, reduced]);
}
