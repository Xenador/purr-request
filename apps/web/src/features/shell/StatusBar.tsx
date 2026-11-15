import { useEffect, useRef, useSyncExternalStore } from 'react';
import { AnimatePresence, m } from 'motion/react';
import { onlineManager, useMutationState } from '@tanstack/react-query';
import { toast } from 'sonner';
import { CloudOff, GitBranch, Moon, Sun, Sunrise, Sunset, ArrowUp, Check } from 'lucide-react';
import type { Me, TimeSlot } from '@purr/shared';
import { useUiStore } from '../../stores/uiStore';
import { useMineTasks } from '../tasks/hooks';
import { useTimeSlot } from '../wallpaper/useTimeSlot';
import { MOD } from './TopBar';
import { SyncPanel } from './SyncPanel';

const SLOT_ICON: Record<TimeSlot, typeof Sun> = {
  morning: Sunrise,
  afternoon: Sun,
  evening: Sunset,
  night: Moon,
};

export function useOnline() {
  return useSyncExternalStore(
    (cb) => onlineManager.subscribe(cb),
    () => onlineManager.isOnline(),
    () => true,
  );
}

export function usePendingCount() {
  return useMutationState({ filters: { status: 'pending', mutationKey: ['tasks'] } }).length;
}

/** VS Code-style status bar (design.md §6.6, UX-04). */
export function StatusBar({ me }: { me: Me }) {
  const slot = useTimeSlot();
  const tasks = useMineTasks();
  const online = useOnline();
  const pending = usePendingCount();
  const syncOpen = useUiStore((s) => s.syncOpen);
  const set = useUiStore((s) => s.set);
  const SlotIcon = SLOT_ICON[slot];
  const todo = tasks?.filter((t) => t.status !== 'done').length ?? 0;
  const zoomies = tasks?.filter((t) => t.status !== 'done' && t.priority === 'zoomies').length ?? 0;

  // Offline / back-online notices (design.md §9).
  const wasOnline = useRef(online);
  useEffect(() => {
    if (wasOnline.current === online) return;
    wasOnline.current = online;
    if (!online) toast("connection's hissing — changes saved locally.", { id: 'net' });
    else if (pending > 0)
      toast(`reconnected. pushing ${pending} change${pending === 1 ? '' : 's'}…`, { id: 'net' });
    else toast.dismiss('net');
  }, [online, pending]);

  const sync = !online ? (
    <>
      <CloudOff size={12} aria-hidden="true" /> offline{pending ? ` · ${pending} queued` : ''}
    </>
  ) : pending ? (
    <>
      <ArrowUp size={12} aria-hidden="true" className="pending-dot" /> {pending} unpushed
    </>
  ) : (
    <>
      <Check size={12} aria-hidden="true" /> synced
    </>
  );

  return (
    <footer className="relative z-30 hidden h-7 shrink-0 items-center gap-4 border-t border-glass-border bg-glass-solid px-3 font-mono text-[12px] leading-4 text-text md:flex 2xl:h-8 2xl:text-[13px]">
      <span className="flex items-center gap-1 text-accent">
        <GitBranch size={12} aria-hidden="true" /> main
      </span>
      <div className="relative">
        <button
          type="button"
          onClick={() => set({ syncOpen: !syncOpen })}
          aria-expanded={syncOpen}
          aria-label={`sync status: ${!online ? 'offline' : pending ? `${pending} unpushed` : 'synced'}`}
          className={`press flex h-7 items-center gap-1 rounded px-1.5 hover:bg-hover ${!online ? 'text-warn' : ''}`}
        >
          {sync}
        </button>
        {syncOpen && <SyncPanel onClose={() => set({ syncOpen: false })} />}
      </div>
      <span className="flex items-center gap-1">
        <AnimatePresence mode="wait" initial={false}>
          <m.span
            key={slot}
            initial={{ opacity: 0, rotate: -90, scale: 0.6 }}
            animate={{ opacity: 1, rotate: 0, scale: 1 }}
            exit={{ opacity: 0, rotate: 90, scale: 0.6 }}
            transition={{ duration: 0.4 }}
            className="inline-flex"
          >
            <SlotIcon size={12} aria-hidden="true" />
          </m.span>
        </AnimatePresence>
        {slot}
      </span>
      <span>
        {todo} todo{zoomies ? ` · ${zoomies} zoomies` : ''}
      </span>
      <span className="ml-auto">{me.themeId}</span>
      <button
        type="button"
        onClick={() => set({ paletteOpen: true })}
        className="press rounded px-1.5 hover:bg-hover"
      >
        {MOD}K for commands
      </button>
      <button
        type="button"
        onClick={() => set({ shortcutsOpen: true })}
        className="press rounded px-1.5 hover:bg-hover"
        aria-label="keyboard shortcuts"
      >
        ?
      </button>
    </footer>
  );
}
