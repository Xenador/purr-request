import { useMotionPrefs } from '../../motion/useMotionPrefs';

interface Props {
  toastId: string | number;
  title: string;
  onUndo: () => void;
}

/** Glass mono toast with an underlined Undo and a 5 s shrinking bar (design.md §6.7). */
export function UndoToast({ title, onUndo }: Props) {
  const { reduced } = useMotionPrefs();
  return (
    <div className="glass relative flex w-[min(92vw,380px)] items-center gap-3 overflow-hidden rounded-card px-4 py-3 font-mono text-[13px] text-text">
      <span className="min-w-0 flex-1 truncate">
        <span aria-hidden="true">🐾 </span>knocked &lsquo;{title}&rsquo; off the table
      </span>
      <button
        type="button"
        onClick={onUndo}
        className="press shrink-0 rounded px-2 py-1 font-semibold text-accent underline underline-offset-4 hover:bg-hover"
      >
        Undo
      </button>
      <span
        aria-hidden="true"
        className="absolute bottom-0 left-0 h-0.5 w-full origin-left bg-accent-ui"
        style={{
          animation: reduced ? undefined : 'undo-bar 5s linear forwards',
          opacity: reduced ? 0.5 : 1,
        }}
      />
    </div>
  );
}
