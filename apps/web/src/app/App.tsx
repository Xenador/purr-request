import { useEffect } from 'react';
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client';
import { useAnnounceStore } from '../stores/announceStore';
import { useMotionPrefs } from '../motion/useMotionPrefs';
import { useActiveTheme, useThemeSync } from '../features/theme/theme';
import { WallpaperStage } from '../features/wallpaper/WallpaperStage';
import { useSlotClock } from '../features/wallpaper/useTimeSlot';
import { persistOptions, queryClient } from './queryClient';
import { Router } from './router';
import { installSessionHandlers } from './session-lifecycle';

installSessionHandlers();

export function App() {
  return (
    <PersistQueryClientProvider
      client={queryClient}
      persistOptions={persistOptions}
      onSuccess={() => void queryClient.resumePausedMutations()}
    >
      <Chrome />
    </PersistQueryClientProvider>
  );
}

/** Everything that lives outside the routes: wallpaper, motion config, live region. Toasts live in the (lazy) app shell. */
function Chrome() {
  useThemeSync();
  useSlotClock();
  const theme = useActiveTheme();
  const { reduced } = useMotionPrefs();

  useEffect(() => {
    document.documentElement.dataset.motion = reduced ? 'reduced' : 'full';
  }, [reduced]);

  return (
    <>
      <WallpaperStage theme={theme} />
      <Router />
      <LiveRegion />
    </>
  );
}

function LiveRegion() {
  const { message, n } = useAnnounceStore();
  return (
    <div aria-live="polite" aria-atomic="true" className="sr-only">
      <span key={n}>{message}</span>
    </div>
  );
}
