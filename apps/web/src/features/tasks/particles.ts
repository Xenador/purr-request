import type confettiType from 'canvas-confetti';

/**
 * Paw-print particles on ONE shared canvas (design.md §7.2), loaded lazily so
 * canvas-confetti isn't in the login bundle.
 */
let fire: Promise<confettiType.CreateTypes> | undefined;
let pawShape: confettiType.Shape | undefined;

// A paw print: one pad + four toes, as a single SVG path.
const PAW_PATH =
  'M12 22c-4 0-7-2.6-7-5.6S8 11 12 11s7 2.4 7 5.4-3 5.6-7 5.6z' +
  'M5 10.5a2.4 3 0 1 1 0.01 0z M9.5 6.5a2.4 3 0 1 1 0.01 0z M14.5 6.5a2.4 3 0 1 1 0.01 0z M19 10.5a2.4 3 0 1 1 0.01 0z';

function getFire() {
  fire ??= import('canvas-confetti').then(({ default: confetti }) => {
    const canvas = document.createElement('canvas');
    canvas.setAttribute('aria-hidden', 'true');
    Object.assign(canvas.style, {
      position: 'fixed',
      inset: '0',
      width: '100%',
      height: '100%',
      pointerEvents: 'none',
      zIndex: '45',
    });
    document.body.appendChild(canvas);
    try {
      pawShape = confetti.shapeFromPath({ path: PAW_PATH });
    } catch {
      pawShape = undefined;
    }
    return confetti.create(canvas, {
      resize: true,
      useWorker: false,
      disableForReducedMotion: false,
    });
  });
  return fire;
}

function themeColors(): string[] {
  const cs = getComputedStyle(document.documentElement);
  const read = (v: string) => cs.getPropertyValue(v).trim();
  // Decorative: paw pink / theme accents, never the text accent.
  return [read('--c-paw'), read('--c-accent-2'), read('--c-mint')].filter(Boolean);
}

/** 6–10 paw prints bursting from a point (task completed). */
export async function pawBurst(x: number, y: number, count = 8) {
  const f = await getFire();
  void f({
    particleCount: count,
    spread: 70,
    startVelocity: 18,
    gravity: 0.7,
    ticks: 90,
    scalar: 1.1,
    origin: { x: x / window.innerWidth, y: y / window.innerHeight },
    colors: themeColors(),
    ...(pawShape ? { shapes: [pawShape] } : {}),
  });
}

/** Gentle wide burst (inbox zero). */
export async function celebrateBurst() {
  const f = await getFire();
  void f({
    particleCount: 40,
    spread: 120,
    startVelocity: 25,
    gravity: 0.6,
    ticks: 160,
    origin: { x: 0.5, y: 0.6 },
    colors: themeColors(),
    ...(pawShape ? { shapes: [pawShape] } : {}),
  });
}

/** Party paper raining down from the top edge (focus session completed, FOCUS-03). */
export async function partyRain(waves = 3) {
  const f = await getFire();
  const colors = themeColors();
  for (let i = 0; i < waves; i++) {
    setTimeout(() => {
      for (const x of [0.15, 0.5, 0.85]) {
        void f({
          particleCount: 28,
          angle: 270,
          spread: 100,
          startVelocity: 12,
          gravity: 0.55,
          drift: (Math.random() - 0.5) * 0.8,
          ticks: 320,
          scalar: 1.05,
          origin: { x: x + (Math.random() - 0.5) * 0.1, y: -0.05 },
          colors,
          ...(pawShape ? { shapes: [pawShape, 'square', 'circle'] } : {}),
        });
      }
    }, i * 350);
  }
}
