import { useState } from 'react';
import { Modal } from '../../components/ui/Modal';
import { useUiStore } from '../../stores/uiStore';
import { endSession, flushPending, pendingCount } from '../../app/session-lifecycle';

/** Start logout: if changes are unpushed, ask first (AUTH-03 AC2). */
export function requestLogout() {
  if (pendingCount() > 0)
    useUiStore.getState().set({ logoutOpen: true, settingsOpen: false, paletteOpen: false });
  else void endSession({ callServer: true });
}

export function LogoutDialog() {
  const open = useUiStore((s) => s.logoutOpen);
  const set = useUiStore((s) => s.set);
  const [pushing, setPushing] = useState(false);
  const [failed, setFailed] = useState(false);
  const n = open ? pendingCount() : 0;
  const close = () => {
    setFailed(false);
    set({ logoutOpen: false });
  };

  const pushAndLogout = async () => {
    setPushing(true);
    const ok = await flushPending();
    setPushing(false);
    if (ok) await endSession({ callServer: true });
    else setFailed(true);
  };

  return (
    <Modal
      open={open}
      onClose={close}
      label="unpushed changes"
      className="w-full max-w-md rounded-card p-5"
    >
      <h2 className="mb-2 font-display text-[20px] font-semibold">
        you have {n} unpushed change{n === 1 ? '' : 's'}.
      </h2>
      <p className="mb-5 font-mono text-[13px] text-muted">
        {failed
          ? "couldn't reach the server. discard them, or stay and try again later."
          : 'push before leaving?'}
      </p>
      <div className="flex flex-wrap justify-end gap-2 font-mono text-[13px]">
        <button
          type="button"
          onClick={close}
          className="press min-h-11 rounded-full px-4 hover:bg-hover"
        >
          Cancel
        </button>
        <button
          type="button"
          onClick={() => void endSession({ callServer: true })}
          className="press min-h-11 rounded-full px-4 text-danger hover:bg-hover"
        >
          Discard
        </button>
        <button
          type="button"
          onClick={() => void pushAndLogout()}
          disabled={pushing}
          className="press min-h-11 rounded-full bg-accent px-5 font-semibold text-on-accent disabled:opacity-60"
        >
          {pushing ? 'pushing…' : 'Push & logout'}
        </button>
      </div>
    </Modal>
  );
}
