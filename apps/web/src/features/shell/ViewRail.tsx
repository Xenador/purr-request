import { CheckCheck, Eye, ListTodo } from 'lucide-react';
import { useUiStore, type View } from '../../stores/uiStore';
import { usePartner } from '../auth/session';

export const VIEWS: { id: View; label: string; icon: typeof ListTodo; keys: string }[] = [
  { id: 'mine', label: 'Mine', icon: ListTodo, keys: 'g m' },
  { id: 'theirs', label: 'Theirs', icon: Eye, keys: 'g t' },
  { id: 'done', label: 'Done', icon: CheckCheck, keys: 'g d' },
];

/** Desktop view rail (md: icons only, lg: labels). */
export function ViewRail() {
  const view = useUiStore((s) => s.view);
  const setView = useUiStore((s) => s.setView);
  const partner = usePartner();
  return (
    <nav
      aria-label="views"
      className="hidden w-16 shrink-0 flex-col gap-1 px-2 pt-2 md:flex lg:w-44 lg:px-4"
    >
      {VIEWS.map((v) => {
        const active = view === v.id;
        const label = v.id === 'theirs' && partner ? `${partner.displayName}'s` : v.label;
        return (
          <button
            key={v.id}
            type="button"
            onClick={() => setView(v.id)}
            aria-current={active ? 'page' : undefined}
            title={`${label} (${v.keys})`}
            className={`press flex min-h-11 items-center gap-3 rounded-card px-3 font-mono text-[13px] transition-colors ${
              active ? 'glass text-accent' : 'text-text hover:bg-hover'
            }`}
          >
            <v.icon size={18} aria-hidden="true" className="shrink-0" />
            <span className="hidden truncate lg:inline">{label}</span>
            <span className="sr-only lg:hidden">{label}</span>
          </button>
        );
      })}
    </nav>
  );
}
