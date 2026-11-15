import { MoreHorizontal } from 'lucide-react';
import { useUiStore } from '../../stores/uiStore';
import { usePartner } from '../auth/session';
import { VIEWS } from './ViewRail';

/** Mobile bottom tab bar: Mine · Theirs · Done · ⋯ (design.md §3.2). */
export function MobileTabBar() {
  const view = useUiStore((s) => s.view);
  const setView = useUiStore((s) => s.setView);
  const set = useUiStore((s) => s.set);
  const partner = usePartner();
  return (
    <nav
      aria-label="views"
      className="glass z-30 mx-3 mb-[max(env(safe-area-inset-bottom),8px)] grid grid-cols-4 rounded-card md:hidden"
    >
      {VIEWS.map((v) => {
        const active = view === v.id;
        return (
          <button
            key={v.id}
            type="button"
            onClick={() => setView(v.id)}
            aria-current={active ? 'page' : undefined}
            className={`press flex min-h-14 flex-col items-center justify-center gap-0.5 font-mono text-[12px] ${active ? 'text-accent' : 'text-text'}`}
          >
            <v.icon size={18} aria-hidden="true" />
            {v.id === 'theirs' && partner ? partner.displayName.split(' ')[0] : v.label}
          </button>
        );
      })}
      <button
        type="button"
        onClick={() => set({ settingsOpen: true })}
        className="press flex min-h-14 flex-col items-center justify-center gap-0.5 font-mono text-[12px] text-text"
        aria-label="more: settings and commands"
      >
        <MoreHorizontal size={18} aria-hidden="true" />
        more
      </button>
    </nav>
  );
}
