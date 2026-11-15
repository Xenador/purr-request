import type { Transition, Variants } from 'motion/react';
import { dur, ease, spring } from './tokens';

/** Every variant ships a `reduced` twin (design.md §7.4). Use `pick()` to choose. */
export interface MotionVariant {
  full: Variants;
  reduced: Variants;
}

export const pick = (v: MotionVariant, reduced: boolean): Variants =>
  reduced ? v.reduced : v.full;

const fade = (d = 0.15): Variants => ({
  initial: { opacity: 0 },
  animate: { opacity: 1, transition: { duration: d } },
  exit: { opacity: 0, transition: { duration: d } },
});

/** Task card enter / exit (paw swat) / layout. `custom` = { delay, swat } */
export const taskCard: MotionVariant = {
  full: {
    initial: { opacity: 0, y: -28, scale: 0.96 },
    animate: (c: { delay?: number } = {}) => ({
      opacity: 1,
      y: 0,
      x: 0,
      rotate: 0,
      scale: 1,
      transition: { ...spring.bouncy, delay: c.delay ?? 0, opacity: { duration: dur.fast } },
    }),
    exit: (c: { swat?: boolean } = {}) =>
      c.swat
        ? {
            x: '-120%',
            rotate: -8,
            opacity: 0,
            transition: { delay: 0.15, duration: 0.3, ease: ease.exit },
          }
        : { opacity: 0, scale: 0.98, transition: { duration: dur.fast, ease: ease.exit } },
  },
  reduced: fade(),
};

/** The paw that swats a deleted card (slides in from the right). */
export const swatPaw: MotionVariant = {
  full: {
    initial: { x: 80, opacity: 0 },
    animate: { x: 0, opacity: 1, transition: { duration: 0.15, ease: ease.emphasized } },
  },
  reduced: { initial: { opacity: 0 }, animate: { opacity: 0 } },
};

/** Undo: card drops back from above. */
export const undoDrop: MotionVariant = {
  full: {
    initial: { y: -40, opacity: 0 },
    animate: { y: 0, opacity: 1, transition: spring.bouncy },
  },
  reduced: fade(),
};

export const sheet: MotionVariant = {
  full: {
    initial: { opacity: 0, x: 40 },
    animate: { opacity: 1, x: 0, transition: { duration: dur.slow, ease: ease.emphasized } },
    exit: { opacity: 0, x: 40, transition: { duration: dur.base, ease: ease.exit } },
  },
  reduced: fade(),
};

export const bottomSheet: MotionVariant = {
  full: {
    initial: { y: '100%' },
    animate: { y: 0, transition: { duration: dur.slow, ease: ease.emphasized } },
    exit: { y: '100%', transition: { duration: dur.base, ease: ease.exit } },
  },
  reduced: fade(),
};

export const palette: MotionVariant = {
  full: {
    initial: { opacity: 0, scale: 0.96 },
    animate: { opacity: 1, scale: 1, transition: { duration: dur.fast, ease: ease.emphasized } },
    exit: { opacity: 0, scale: 0.98, transition: { duration: 0.11, ease: ease.exit } },
  },
  reduced: fade(),
};

export const backdrop: MotionVariant = {
  full: fade(dur.fast),
  reduced: fade(),
};

/** Mine ↔ Theirs: horizontal slide; `custom` = direction (+1 / -1). */
export const viewSlide: MotionVariant = {
  full: {
    initial: (d: number) => ({ x: `${d * 6}%`, opacity: 0 }),
    animate: { x: 0, opacity: 1, transition: { duration: 0.3, ease: ease.emphasized } },
    exit: (d: number) => ({
      x: `${d * -6}%`,
      opacity: 0,
      transition: { duration: 0.2, ease: ease.exit },
    }),
  },
  reduced: fade(),
};

/** Login: password field slides up; other cat slides away. */
export const riseIn: MotionVariant = {
  full: {
    initial: { opacity: 0, y: 24 },
    animate: { opacity: 1, y: 0, transition: { duration: dur.slow, ease: ease.emphasized } },
    exit: { opacity: 0, y: 12, transition: { duration: dur.fast, ease: ease.exit } },
  },
  reduced: fade(),
};

export const catAway: MotionVariant = {
  full: {
    initial: { opacity: 0, scale: 0.9 },
    animate: { opacity: 1, scale: 1, x: 0, transition: spring.gentle },
    exit: { opacity: 0, x: 80, scale: 0.9, transition: { duration: dur.base, ease: ease.exit } },
  },
  reduced: fade(),
};

/** Small "completion copy" tag that pops on a card for 1.2 s. */
export const popTag: MotionVariant = {
  full: {
    initial: { opacity: 0, y: 6, scale: 0.9 },
    animate: { opacity: 1, y: 0, scale: 1, transition: spring.snappy },
    exit: { opacity: 0, y: -6, transition: { duration: dur.fast } },
  },
  reduced: fade(),
};

/** Paw stamp on complete: 0 → 1.2 → 1. */
export const pawStamp: MotionVariant = {
  full: {
    initial: { scale: 0, opacity: 0 },
    animate: {
      scale: [0, 1.2, 1],
      opacity: 1,
      transition: { duration: 0.32, times: [0, 0.6, 1], ease: ease.emphasized },
    },
    exit: { scale: 0, opacity: 0, transition: { duration: dur.fast } },
  },
  reduced: fade(),
};

export const layoutTransition = (reduced: boolean): Transition =>
  reduced ? { duration: 0 } : spring.gentle;
