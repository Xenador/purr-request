import { lazy, Suspense } from 'react';
import { Toaster } from 'sonner';
import { AnimatePresence, m } from 'motion/react';
import { useMotionPrefs } from '../../motion/useMotionPrefs';
import { pick, viewSlide } from '../../motion/variants';
import { useUiStore } from '../../stores/uiStore';
import type { Session } from '../auth/session';
import { MineView } from '../tasks/MineView';
import { TaskSheet } from '../tasks/TaskSheet';
import { MobileAdd } from './MobileAdd';
import { MobileTabBar } from './MobileTabBar';
import { ShellMascot } from './ShellMascot';
import { StatusBar } from './StatusBar';
import { TopBar } from './TopBar';
import { ViewRail } from './ViewRail';
import { LogoutDialog } from './LogoutDialog';
import { useFocusCompletion } from '../focus/useFocusCompletion';

// Lazy: partner view, settings, palette and shortcut sheet (conventions.md §3).
const PartnerView = lazy(() =>
  import('../partner/PartnerView').then((m) => ({ default: m.PartnerView })),
);
const SettingsSheet = lazy(() =>
  import('./SettingsSheet').then((m) => ({ default: m.SettingsSheet })),
);
const CommandPalette = lazy(() =>
  import('../palette/CommandPalette').then((m) => ({ default: m.CommandPalette })),
);
const ShortcutSheet = lazy(() =>
  import('./ShortcutSheet').then((m) => ({ default: m.ShortcutSheet })),
);
const FocusSheet = lazy(() =>
  import('../focus/FocusSheet').then((m) => ({ default: m.FocusSheet })),
);

// Warm the partner chunk right after the shell paints so switching is instant (PART-01 AC4).
if (typeof window !== 'undefined') {
  const idle = window.requestIdleCallback ?? ((cb: () => void) => setTimeout(cb, 300));
  idle(() => {
    void import('../partner/PartnerView');
    void import('../focus/FocusSheet');
  });
}

export function AppShell({ session }: { session: Session }) {
  const view = useUiStore((s) => s.view);
  const dir = useUiStore((s) => s.viewDir);
  const paletteOpen = useUiStore((s) => s.paletteOpen);
  const settingsOpen = useUiStore((s) => s.settingsOpen);
  const shortcutsOpen = useUiStore((s) => s.shortcutsOpen);
  const focusOpen = useUiStore((s) => s.focusOpen);
  useFocusCompletion();
  const { reduced } = useMotionPrefs();
  const { me, partner } = session;

  return (
    <div className="relative z-30 flex h-full flex-col">
      <a
        href="#main"
        className="sr-only-focusable fixed top-2 left-2 z-50 rounded bg-accent px-3 py-2 text-on-accent"
      >
        skip to tasks
      </a>
      <TopBar me={me} />
      <div className="flex min-h-0 flex-1">
        <ViewRail />
        <main id="main" className="flex min-h-0 flex-1 justify-center px-3 pb-2 md:px-6">
          <section
            aria-label={
              view === 'theirs'
                ? `${partner.displayName}'s tasks`
                : view === 'done'
                  ? 'done'
                  : 'my tasks'
            }
            data-theme={view === 'theirs' ? partner.themeId : undefined}
            className="glass flex min-h-0 w-full max-w-[720px] flex-col overflow-hidden rounded-card p-3 md:p-4"
            style={{ fontFamily: 'var(--font-body)', color: 'var(--c-text)' }}
          >
            <AnimatePresence mode="wait" custom={dir} initial={false}>
              <m.div
                key={view}
                custom={dir}
                variants={pick(viewSlide, reduced)}
                initial="initial"
                animate="animate"
                exit="exit"
                className="flex min-h-0 flex-1 flex-col"
              >
                {view === 'theirs' ? (
                  <Suspense fallback={null}>
                    <PartnerView partner={partner} />
                  </Suspense>
                ) : (
                  <MineView me={me} mode={view} />
                )}
              </m.div>
            </AnimatePresence>
          </section>
        </main>
      </div>
      <StatusBar me={me} />
      <MobileTabBar />
      <MobileAdd />
      <ShellMascot kind={me.mascot} />
      <Toaster
        position="bottom-center"
        offset={56}
        mobileOffset={84}
        gap={8}
        theme={me.themeId === 'mochi' ? 'light' : 'dark'}
        toastOptions={{ duration: 5000 }}
      />
      <TaskSheet />
      <LogoutDialog />
      <Suspense fallback={null}>
        {paletteOpen && <CommandPalette />}
        {settingsOpen && <SettingsSheet />}
        {shortcutsOpen && <ShortcutSheet />}
        {focusOpen && <FocusSheet />}
      </Suspense>
    </div>
  );
}
