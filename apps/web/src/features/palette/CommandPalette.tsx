import { useState } from 'react';
import { Command } from 'cmdk';
import { TIME_SLOTS } from '@purr/shared';
import { Modal } from '../../components/ui/Modal';
import { useUiStore } from '../../stores/uiStore';
import { useMe } from '../auth/session';
import { mascotEmit } from '../mascot/mascotStore';
import { useMineTasks, usePartnerTasks } from '../tasks/hooks';
import { useUpdatePreferences } from '../theme/prefs';
import { useSwitchTheme } from '../theme/useSwitchTheme';
import { DEV_TOOLS } from '../wallpaper/useTimeSlot';
import { requestLogout } from '../shell/LogoutDialog';
import { playSound, preloadSounds } from '../theme/sound';

const group =
  'px-2 pt-2 pb-1 font-mono text-[11px] uppercase tracking-[0.06em] text-muted [&_[cmdk-group-heading]]:px-1 [&_[cmdk-group-heading]]:pb-1';
const item =
  'flex min-h-10 cursor-pointer items-center gap-2 rounded px-2 font-mono text-[13px] text-text data-[selected=true]:bg-accent data-[selected=true]:text-on-accent';

/** Ctrl/⌘+K palette (TASK-08). Fully keyboard-driven, announced as a dialog. */
export function CommandPalette() {
  const set = useUiStore((s) => s.set);
  const ui = useUiStore.getState;
  const me = useMe();
  const mine = useMineTasks() ?? [];
  const theirs = usePartnerTasks() ?? [];
  const switchTheme = useSwitchTheme();
  const update = useUpdatePreferences();
  const [q, setQ] = useState('');
  const close = () => set({ paletteOpen: false });
  const run = (fn: () => void) => () => {
    close();
    fn();
  };

  // Easter egg (UX-09): typing "meow" makes the cat purr. Never blocks anything.
  const onValue = (v: string) => {
    setQ(v);
    if (v.trim().toLowerCase() === 'meow') mascotEmit('completed');
  };

  if (!me) return null;
  const p = me.preferences;

  return (
    <Modal
      open
      onClose={close}
      label="command palette"
      className="w-full max-w-xl overflow-hidden rounded-card"
    >
      <Command label="command palette" loop>
        <div className="flex items-center gap-2 border-b border-glass-border px-4">
          <span className="font-mono text-accent" aria-hidden="true">
            &gt;
          </span>
          <Command.Input
            value={q}
            onValueChange={onValue}
            placeholder="type a command or search tasks…"
            className="min-h-12 flex-1 bg-transparent font-mono text-[15px] text-text outline-none placeholder:text-muted/70 focus-visible:shadow-none focus-visible:outline-none"
          />
        </div>
        <Command.List className="max-h-[50vh] overflow-y-auto p-2">
          <Command.Empty className="px-2 py-6 text-center font-mono text-[13px] text-muted">
            grep found nothing. try another word?
          </Command.Empty>

          <Command.Group heading="views" className={group}>
            <Command.Item className={item} onSelect={run(() => ui().focusQuickAdd())}>
              + add task <span className="ml-auto opacity-70">n</span>
            </Command.Item>
            <Command.Item className={item} onSelect={run(() => ui().focusSearch())}>
              search tasks <span className="ml-auto opacity-70">/</span>
            </Command.Item>
            <Command.Item className={item} onSelect={run(() => ui().setView('mine'))}>
              go to Mine <span className="ml-auto opacity-70">g m</span>
            </Command.Item>
            <Command.Item className={item} onSelect={run(() => ui().setView('theirs'))}>
              go to Theirs <span className="ml-auto opacity-70">g t</span>
            </Command.Item>
            <Command.Item className={item} onSelect={run(() => ui().setView('done'))}>
              go to Done <span className="ml-auto opacity-70">g d</span>
            </Command.Item>
          </Command.Group>

          <Command.Group heading="theme" className={group}>
            {(['void', 'mochi'] as const).map((t) => (
              <Command.Item
                key={t}
                className={item}
                value={`theme ${t}`}
                onSelect={run(() => switchTheme(t))}
              >
                switch theme: {t}{' '}
                {me.themeId === t && <span className="ml-auto opacity-70">current</span>}
              </Command.Item>
            ))}
          </Command.Group>

          <Command.Group heading="settings" className={group}>
            <Command.Item
              className={item}
              onSelect={run(() => {
                void update({ preferences: { sound: !p.sound } });
                if (!p.sound) {
                  preloadSounds();
                  playSound('complete', { force: true });
                }
              })}
            >
              toggle sound <span className="ml-auto opacity-70">{p.sound ? 'on' : 'off'}</span>
            </Command.Item>
            <Command.Item
              className={item}
              onSelect={run(
                () =>
                  void update({
                    preferences: { wallpaperMotion: p.wallpaperMotion === 'off' ? 'auto' : 'off' },
                  }),
              )}
            >
              toggle wallpaper motion{' '}
              <span className="ml-auto opacity-70">{p.wallpaperMotion}</span>
            </Command.Item>
            <Command.Item className={item} onSelect={run(() => set({ settingsOpen: true }))}>
              open settings
            </Command.Item>
            <Command.Item className={item} onSelect={run(() => set({ shortcutsOpen: true }))}>
              keyboard shortcuts <span className="ml-auto opacity-70">?</span>
            </Command.Item>
            <Command.Item className={item} onSelect={run(requestLogout)}>
              log out
            </Command.Item>
          </Command.Group>

          {DEV_TOOLS && (
            <Command.Group heading="dev" className={group}>
              {TIME_SLOTS.map((s) => (
                <Command.Item
                  key={s}
                  className={item}
                  value={`force slot ${s}`}
                  onSelect={run(() => set({ forcedSlot: s }))}
                >
                  force slot: {s}
                </Command.Item>
              ))}
              <Command.Item className={item} onSelect={run(() => set({ forcedSlot: null }))}>
                force slot: clear (use clock)
              </Command.Item>
            </Command.Group>
          )}

          {q.trim().length > 0 && (
            <Command.Group heading="tasks" className={group}>
              {mine.map((t) => (
                <Command.Item
                  key={t.id}
                  value={`task ${t.title} ${t.tags.join(' ')} ${t.id}`}
                  className={item}
                  onSelect={run(() => ui().openTask(t.id))}
                >
                  {t.status === 'done' ? '✓' : '○'} <span className="truncate">{t.title}</span>
                </Command.Item>
              ))}
              {theirs.map((t) => (
                <Command.Item
                  key={t.id}
                  value={`partner ${t.title} ${t.tags.join(' ')} ${t.id}`}
                  className={item}
                  onSelect={run(() => {
                    ui().setView('theirs');
                    ui().openTask(t.id);
                  })}
                >
                  🔒 <span className="truncate">{t.title}</span>
                  <span className="ml-auto opacity-70">theirs</span>
                </Command.Item>
              ))}
            </Command.Group>
          )}
        </Command.List>
      </Command>
    </Modal>
  );
}
