import { Command, Moon, Settings, Sun } from 'lucide-react';
import type { Me } from '@purr/shared';
import { PawIcon } from '../../components/ui/icons';
import { FocusButton } from '../focus/FocusButton';
import { useUiStore } from '../../stores/uiStore';
import { useSwitchTheme } from '../theme/useSwitchTheme';
import { greeting } from '../theme/copy';
import { useTimeSlot } from '../wallpaper/useTimeSlot';
import { MorphText } from './MorphText';
import { MobileMascot } from './ShellMascot';

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.platform);
export const MOD = isMac ? '⌘' : 'Ctrl';

/** Transparent top bar: logo, slot greeting, ⌘K and theme toggle (design.md §3.1). */
export function TopBar({ me }: { me: Me }) {
  const slot = useTimeSlot();
  const switchTheme = useSwitchTheme();
  const set = useUiStore((s) => s.set);

  return (
    <header className="flex items-center gap-3 px-4 pt-[max(env(safe-area-inset-top),12px)] pb-2 md:px-6 md:pt-4">
      <div className="flex shrink-0 items-center gap-2 font-mono text-[13px] text-text">
        <PawIcon size={16} className="text-paw" />
        <span className="hidden lg:inline">DayOne</span>
      </div>
      <h1 className="line-clamp-2 min-w-0 flex-1 text-left font-display text-[16px] leading-5 md:truncate md:text-center md:leading-7 font-semibold text-text md:text-[22px] lg:text-[28px] lg:leading-[34px]">
        <MorphText text={greeting(slot, me.displayName)} />
      </h1>
      <MobileMascot kind={me.mascot} />
      <div className="flex shrink-0 items-center gap-1">
        <button
          type="button"
          onClick={() => set({ paletteOpen: true })}
          className="press hidden h-11 items-center gap-1.5 rounded-full px-3 font-mono text-[12px] text-text hover:bg-hover md:flex"
          aria-keyshortcuts={isMac ? 'Meta+K' : 'Control+K'}
        >
          <Command size={14} aria-hidden="true" /> {MOD}K
          <span className="sr-only"> command palette</span>
        </button>
        <button
          type="button"
          onClick={(e) => switchTheme(undefined, { x: e.clientX, y: e.clientY })}
          className="press flex h-11 w-11 items-center justify-center rounded-full text-text hover:bg-hover"
          aria-label={`switch to ${me.themeId === 'void' ? 'mochi' : 'void'} theme`}
        >
          {me.themeId === 'void' ? (
            <Sun size={18} aria-hidden="true" />
          ) : (
            <Moon size={18} aria-hidden="true" />
          )}
        </button>
        <FocusButton />
        <button
          type="button"
          onClick={() => set({ settingsOpen: true })}
          className="press flex h-11 w-11 items-center justify-center rounded-full text-text hover:bg-hover"
          aria-label="settings"
        >
          <Settings size={18} aria-hidden="true" />
        </button>
      </div>
    </header>
  );
}
