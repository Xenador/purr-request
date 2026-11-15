import { useEffect } from 'react';
import { LazyMotion, MotionConfig } from 'motion/react';
import { useMotionPrefs } from '../../motion/useMotionPrefs';
import { useIsRestoring, useQueryClient } from '@tanstack/react-query';
import { useSession } from '../auth/session';
import { useMascotIdle } from '../mascot/useMascotIdle';
import { useEvents } from '../partner/useEvents';
import { mascotEmit } from '../mascot/mascotStore';
import { AppShell } from './AppShell';
import { useShortcuts } from './useShortcuts';

// Motion (and its features, loaded async) only ships with the app chunk, never the login screen.
const loadMotionFeatures = () => import('../../motion/features').then((r) => r.default);

/** Authenticated app (lazy chunk). Renders from cache; bootstrap revalidates silently. */
export function AppRoute() {
  const qc = useQueryClient();
  const restoring = useIsRestoring();
  const { reduced } = useMotionPrefs();
  // Don't fetch until the persisted cache is restored (avoids a double request on boot).
  const session = useSession(qc, !restoring);
  useEvents(!restoring && Boolean(session.data));
  useShortcuts();
  useMascotIdle();

  useEffect(() => {
    mascotEmit('login');
  }, []);

  if (!session.data) return null; // first ~30 ms while IndexedDB restores — no loader by design
  return (
    <LazyMotion features={loadMotionFeatures} strict>
      <MotionConfig reducedMotion={reduced ? 'always' : 'never'}>
        <AppShell session={session.data} />
      </MotionConfig>
    </LazyMotion>
  );
}
