import { PawIcon } from '../../components/ui/icons';
import { Modal } from '../../components/ui/Modal';
import { useUiStore } from '../../stores/uiStore';
import { QuickAdd } from '../tasks/QuickAdd';

/** Mobile: floating paw button → bottom-sheet quick-add with the keyboard raised. */
export function MobileAdd() {
  const open = useUiStore((s) => s.quickAddOpen);
  const view = useUiStore((s) => s.view);
  const set = useUiStore((s) => s.set);
  return (
    <>
      {view === 'mine' && (
        <button
          type="button"
          onClick={() => set({ quickAddOpen: true })}
          aria-label="add task"
          className="press fixed right-4 bottom-[calc(max(env(safe-area-inset-bottom),8px)+72px)] z-40 flex h-14 w-14 items-center justify-center rounded-full bg-accent text-on-accent shadow-[var(--shadow-lift)] md:hidden"
        >
          <PawIcon size={24} />
        </button>
      )}
      <Modal
        open={open}
        onClose={() => set({ quickAddOpen: false })}
        label="add a task"
        kind="bottom"
        className="w-full rounded-t-[var(--radius-card)] p-3 pb-[max(env(safe-area-inset-bottom),12px)]"
      >
        <QuickAdd autoFocus />
      </Modal>
    </>
  );
}
