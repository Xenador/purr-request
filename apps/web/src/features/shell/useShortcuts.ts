import { useEffect } from 'react';
import { useUiStore, type View } from '../../stores/uiStore';

const isTyping = (t: EventTarget | null) => {
  const el = t as HTMLElement | null;
  return Boolean(el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName)));
};

/** Visible task cards, in DOM order (works for any view). */
const visibleIds = () =>
  [...document.querySelectorAll<HTMLElement>('main [data-task-id]')].map(
    (el) => el.dataset.taskId!,
  );

/**
 * Global shortcuts (TASK-09). Disabled while typing, except Esc. Per-card keys
 * (x, e, Delete, Alt+↑/↓) are handled on the focused card itself.
 */
export function useShortcuts() {
  useEffect(() => {
    let g = false;
    let gTimer: ReturnType<typeof setTimeout>;

    const onKey = (e: KeyboardEvent) => {
      const ui = useUiStore.getState();
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        ui.set({ paletteOpen: !ui.paletteOpen });
        return;
      }
      if (e.key === 'Escape') {
        if (ui.search && !isTyping(e.target)) ui.setSearch('');
        return;
      }
      if (isTyping(e.target) || e.metaKey || e.ctrlKey || e.altKey) return;
      if (
        ui.paletteOpen ||
        ui.settingsOpen ||
        ui.openTaskId ||
        ui.logoutOpen ||
        ui.shortcutsOpen ||
        ui.focusOpen
      )
        return;

      if (g) {
        g = false;
        const to: Record<string, View> = { m: 'mine', t: 'theirs', d: 'done' };
        const v = to[e.key];
        if (v) {
          e.preventDefault();
          ui.setView(v);
        }
        return;
      }

      switch (e.key) {
        case 'g':
          g = true;
          clearTimeout(gTimer);
          gTimer = setTimeout(() => (g = false), 1000);
          break;
        case 'n':
          e.preventDefault();
          if (window.matchMedia('(max-width: 767px)').matches)
            ui.set({ view: 'mine', quickAddOpen: true });
          else ui.focusQuickAdd();
          break;
        case '/':
          e.preventDefault();
          ui.focusSearch();
          break;
        case '?':
          e.preventDefault();
          ui.set({ shortcutsOpen: true });
          break;
        case 'j':
        case 'k': {
          e.preventDefault();
          const ids = visibleIds();
          if (!ids.length) return;
          const i = ui.focusedId ? ids.indexOf(ui.focusedId) : -1;
          const next =
            e.key === 'j' ? Math.min(ids.length - 1, i + 1) : Math.max(0, i === -1 ? 0 : i - 1);
          const id = ids[next]!;
          ui.setFocused(id);
          document.querySelector<HTMLElement>(`main [data-task-id="${id}"]`)?.focus();
          break;
        }
        default:
          break;
      }
    };
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      clearTimeout(gTimer);
    };
  }, []);
}
