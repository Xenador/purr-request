import { Modal } from '../../components/ui/Modal';
import { useUiStore } from '../../stores/uiStore';
import { MOD } from './TopBar';

export const SHORTCUTS: [string, string][] = [
  ['n', 'new task'],
  ['/', 'search'],
  ['j / k', 'next / previous task'],
  ['x', 'toggle done'],
  ['e', 'edit title'],
  ['Enter', 'open details'],
  ['Delete', 'delete (with undo)'],
  ['Alt + ↑ / ↓', 'move task'],
  ['g m', 'Mine'],
  ['g t', 'Theirs'],
  ['g d', 'Done'],
  [`${MOD} + K`, 'command palette'],
  ['?', 'this sheet'],
  ['Esc', 'close / cancel'],
];

/** Keyboard shortcut sheet (TASK-09). */
export function ShortcutSheet() {
  const set = useUiStore((s) => s.set);
  return (
    <Modal
      open
      onClose={() => set({ shortcutsOpen: false })}
      label="keyboard shortcuts"
      className="w-full max-w-md rounded-card p-5"
    >
      <h2 className="mb-4 font-display text-[20px] font-semibold">keyboard shortcuts</h2>
      <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2 font-mono text-[13px]">
        {SHORTCUTS.map(([k, d]) => (
          <div key={k} className="contents">
            <dt>
              <kbd className="rounded bg-chip px-1.5 py-0.5 text-accent">{k}</kbd>
            </dt>
            <dd className="text-text">{d}</dd>
          </div>
        ))}
      </dl>
    </Modal>
  );
}
