import type { Mascot as MascotKind } from '@purr/shared';
import { Mascot } from '../mascot/Mascot';
import { useMascotStore } from '../mascot/mascotStore';

const VT = { viewTransitionName: 'purr-mascot' } as const;

/**
 * Desktop shell mascot, bottom-left (design.md §3.1). On mobile it sits inline in
 * the top bar (see TopBar). The visible one carries `view-transition-name` for
 * the login → app jump; hidden (display:none) elements aren't captured.
 */
export function ShellMascot({ kind }: { kind: MascotKind }) {
  const state = useMascotStore((s) => s.state);
  return (
    <div className="pointer-events-none fixed bottom-12 left-4 z-40 hidden md:block 2xl:bottom-14">
      <div className="2xl:hidden" style={VT}>
        <Mascot kind={kind} state={state} size={96} trackCursor />
      </div>
      <div className="hidden 2xl:block" style={VT}>
        <Mascot kind={kind} state={state} size={120} trackCursor />
      </div>
    </div>
  );
}

/** Small mascot for the mobile top bar. */
export function MobileMascot({ kind }: { kind: MascotKind }) {
  const state = useMascotStore((s) => s.state);
  return (
    <div className="pointer-events-none shrink-0 md:hidden" style={VT}>
      <Mascot kind={kind} state={state} size={40} />
    </div>
  );
}
