import { m } from 'motion/react';
import type { Mascot as MascotKind } from '@purr/shared';
import { Mascot } from '../mascot/Mascot';
import type { MascotState } from '../mascot/mascotStore';

/** Empty states: a mascot pose + one line of dev/cat copy (UX-03, design.md §9). */
export function EmptyState({
  mascot,
  pose,
  copy,
}: {
  mascot: MascotKind;
  pose: MascotState;
  copy: string;
}) {
  return (
    <m.li
      layout="position"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1, transition: { duration: 0.24, delay: 0.1 } }}
      exit={{ opacity: 0, transition: { duration: 0.1 } }}
      className="flex list-none flex-col items-center gap-2 py-8 text-center"
    >
      <Mascot kind={mascot} state={pose} size={72} />
      <p className="font-mono text-[13px] text-muted">{copy}</p>
    </m.li>
  );
}
