import type { ReactNode } from 'react';
import { Keyboard, LogOut } from 'lucide-react';
import { THEME_IDS, type Preferences, type ThemeId } from '@purr/shared';
import { Modal } from '../../components/ui/Modal';
import { useUiStore } from '../../stores/uiStore';
import { useMe } from '../auth/session';
import { Mascot } from '../mascot/Mascot';
import { useUpdatePreferences } from '../theme/prefs';
import { useSwitchTheme } from '../theme/useSwitchTheme';
import { THEME_MASCOT } from '@purr/shared';
import { requestLogout } from './LogoutDialog';
import { playSound, preloadSounds } from '../theme/sound';

function Row({ label, id, children }: { label: string; id: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <span id={id} className="section-label">
        {label}
      </span>
      {children}
    </div>
  );
}

function Choice<T extends string>({
  value,
  options,
  onChange,
  labelledBy,
}: {
  value: T;
  options: { v: T; label: string }[];
  onChange: (v: T) => void;
  labelledBy: string;
}) {
  return (
    <div role="radiogroup" aria-labelledby={labelledBy} className="flex flex-wrap gap-1.5">
      {options.map((o) => (
        <button
          key={o.v}
          type="button"
          role="radio"
          aria-checked={value === o.v}
          onClick={() => onChange(o.v)}
          className={`chip press min-h-11 px-4 ${value === o.v ? 'bg-accent font-semibold text-on-accent' : 'hover:bg-hover'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Settings sheet (design.md §6.8). */
export function SettingsSheet() {
  const me = useMe();
  const set = useUiStore((s) => s.set);
  const update = useUpdatePreferences();
  const switchTheme = useSwitchTheme();
  if (!me) return null;
  const p = me.preferences;
  const setPref = (patch: Partial<Preferences>) => void update({ preferences: patch });
  const close = () => set({ settingsOpen: false });

  return (
    <Modal
      open
      onClose={close}
      label="settings"
      kind="side"
      className="flex h-full w-full flex-col gap-6 overflow-y-auto p-5 md:w-[400px] md:rounded-card"
    >
      <h2 className="font-display text-[22px] font-semibold">settings</h2>

      <Row label="theme" id="s-theme">
        <div role="radiogroup" aria-labelledby="s-theme" className="grid grid-cols-2 gap-3">
          {THEME_IDS.map((t: ThemeId) => (
            <button
              key={t}
              type="button"
              role="radio"
              aria-checked={me.themeId === t}
              onClick={(e) => switchTheme(t, { x: e.clientX, y: e.clientY })}
              data-theme={t}
              className="press flex flex-col items-center gap-2 rounded-card border-2 p-3"
              style={{
                background: 'var(--c-surface)',
                color: 'var(--c-text)',
                borderColor: me.themeId === t ? 'var(--c-accent-ui)' : 'var(--c-glass-border)',
              }}
            >
              <Mascot kind={THEME_MASCOT[t]} size={56} />
              <span className="font-display text-[15px] font-semibold">{t}</span>
              <span className="flex gap-1" aria-hidden="true">
                {['--c-accent', '--c-accent-2', '--c-warn'].map((c) => (
                  <span
                    key={c}
                    className="h-3 w-3 rounded-full"
                    style={{ background: `var(${c})` }}
                  />
                ))}
              </span>
            </button>
          ))}
        </div>
      </Row>

      <Row label="wallpaper motion" id="s-wall">
        <Choice
          labelledBy="s-wall"
          value={p.wallpaperMotion}
          onChange={(v) => setPref({ wallpaperMotion: v })}
          options={[
            { v: 'auto', label: 'auto' },
            { v: 'on', label: 'on' },
            { v: 'off', label: 'off' },
          ]}
        />
      </Row>

      <Row label="sound" id="s-sound">
        <Choice
          labelledBy="s-sound"
          value={p.sound ? 'on' : 'off'}
          onChange={(v) => {
            setPref({ sound: v === 'on' });
            if (v === 'on') {
              preloadSounds();
              playSound('complete', { force: true }); // instant preview
            }
          }}
          options={[
            { v: 'off', label: 'off' },
            { v: 'on', label: 'on' },
          ]}
        />
      </Row>

      <div className="mt-auto flex flex-col gap-2 font-mono text-[13px]">
        <button
          type="button"
          onClick={() => set({ settingsOpen: false, shortcutsOpen: true })}
          className="press flex min-h-11 items-center gap-2 rounded px-2 hover:bg-hover"
        >
          <Keyboard size={16} aria-hidden="true" /> keyboard shortcuts
        </button>
        <button
          type="button"
          onClick={() => set({ settingsOpen: false, paletteOpen: true })}
          className="press flex min-h-11 items-center gap-2 rounded px-2 hover:bg-hover"
        >
          <span aria-hidden="true">&gt;_</span> command palette
        </button>
        <button
          type="button"
          onClick={requestLogout}
          className="press flex min-h-11 items-center gap-2 rounded px-2 text-danger hover:bg-hover"
        >
          <LogOut size={16} aria-hidden="true" /> log out ({me.displayName})
        </button>
      </div>
    </Modal>
  );
}
