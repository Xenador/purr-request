import { qk } from '../../app/queryKeys';
import type { Session } from '../auth/session';

export type SoundName = 'complete' | 'delete' | 'error' | 'login' | 'focusDone';
type Theme = 'void' | 'mochi';

/**
 * Theme sounds (UX-06, design.md §4.1/§4.2). Off by default; played only when
 * the user turned sound on. Uses Web Audio, so it respects the system/tab mute.
 *
 * Samples: drop files at  apps/web/public/sounds/<theme>/<name>.<ext>
 *   theme = void | mochi · name = complete | delete | error | login | focusDone · ext = mp3 | ogg | wav
 * e.g. public/sounds/mochi/complete.mp3. Missing files fall back to a tiny
 * synthesized sound, so you can add them one at a time.
 */
const EXTS = ['mp3', 'ogg', 'wav'] as const;
const SAMPLE_GAIN = 0.6;

let ctx: AudioContext | undefined;
const samples = new Map<string, Promise<AudioBuffer | null>>();

/** Create/resume audio inside a user gesture (e.g. the login submit) so a sound
 *  played after an async step (the login request) isn't blocked by the browser. */
export const primeAudio = () => void audio();

function audio(): AudioContext | undefined {
  try {
    ctx ??= new AudioContext();
    // Browsers start audio suspended until a user gesture; resume every time (cheap).
    if (ctx.state === 'suspended') void ctx.resume().catch(() => undefined);
    return ctx;
  } catch {
    return undefined;
  }
}

// Unlock audio on the first interaction so the first sound isn't swallowed.
if (typeof window !== 'undefined') {
  const unlock = () => {
    if (ctx) void ctx.resume().catch(() => undefined);
  };
  window.addEventListener('pointerdown', unlock, { passive: true });
  window.addEventListener('keydown', unlock);
}

/** Fetch + decode a sample once; null when no file exists (or it isn't audio). */
function loadSample(ac: AudioContext, theme: Theme, name: SoundName): Promise<AudioBuffer | null> {
  const key = `${theme}/${name}`;
  let p = samples.get(key);
  if (!p) {
    p = (async () => {
      for (const ext of EXTS) {
        try {
          const res = await fetch(`/sounds/${key}.${ext}`);
          // The SPA fallback answers unknown paths with index.html — only accept audio.
          if (!res.ok || !(res.headers.get('content-type') ?? '').startsWith('audio/')) continue;
          return await ac.decodeAudioData(await res.arrayBuffer());
        } catch {
          /* try the next extension */
        }
      }
      return null;
    })();
    samples.set(key, p);
  }
  return p;
}

function playBuffer(ac: AudioContext, buf: AudioBuffer) {
  const src = ac.createBufferSource();
  const gain = ac.createGain();
  gain.gain.value = SAMPLE_GAIN;
  src.buffer = buf;
  src.connect(gain).connect(ac.destination);
  src.start();
}

/** Synth "meow": a filtered sawtooth that rises then falls, with a little vibrato. */
function playMeow(ac: AudioContext, theme: Theme) {
  const now = ac.currentTime;
  const base = theme === 'mochi' ? 620 : 440; // Mochi is a smaller, higher cat
  const dur = 0.55;
  const osc = ac.createOscillator();
  const filter = ac.createBiquadFilter();
  const gain = ac.createGain();
  const lfo = ac.createOscillator();
  const lfoGain = ac.createGain();
  osc.type = 'sawtooth';
  filter.type = 'lowpass';
  filter.Q.value = 6;
  lfo.frequency.value = 7;
  lfoGain.gain.value = base * 0.02;
  lfo.connect(lfoGain).connect(osc.frequency);
  osc.connect(filter).connect(gain).connect(ac.destination);
  // "m-" → "eow": pitch and brightness rise, then fall away.
  osc.frequency.setValueAtTime(base * 0.9, now);
  osc.frequency.exponentialRampToValueAtTime(base * 1.45, now + dur * 0.35);
  osc.frequency.exponentialRampToValueAtTime(base * 0.75, now + dur);
  filter.frequency.setValueAtTime(700, now);
  filter.frequency.exponentialRampToValueAtTime(2600, now + dur * 0.35);
  filter.frequency.exponentialRampToValueAtTime(600, now + dur);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(0.09, now + 0.06);
  gain.gain.setValueAtTime(0.09, now + dur * 0.5);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
  osc.start(now);
  lfo.start(now);
  osc.stop(now + dur + 0.02);
  lfo.stop(now + dur + 0.02);
}

function playSynth(ac: AudioContext, theme: Theme, name: SoundName) {
  if (name === 'login') return playMeow(ac, theme);
  const now = ac.currentTime;
  const osc = ac.createOscillator();
  const gain = ac.createGain();
  osc.connect(gain).connect(ac.destination);
  const recipe = RECIPES[theme][name as Exclude<SoundName, 'login'>];
  osc.type = recipe.type;
  osc.frequency.setValueAtTime(recipe.from, now);
  osc.frequency.exponentialRampToValueAtTime(recipe.to, now + recipe.dur);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(recipe.vol, now + 0.01);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + recipe.dur);
  osc.start(now);
  osc.stop(now + recipe.dur + 0.02);
}

export function playSound(name: SoundName, opts: { force?: boolean } = {}) {
  const ac = audio(); // create/resume synchronously, inside the user's gesture
  if (!ac) return;
  // Read the preference lazily to avoid an import cycle with the query client.
  void import('../../app/queryClient').then(async ({ queryClient }) => {
    const s = queryClient.getQueryData<Session>(qk.bootstrap);
    if (!opts.force && !s?.me.preferences.sound) return;
    const theme: Theme = document.documentElement.dataset.theme === 'mochi' ? 'mochi' : 'void';
    const buf = await loadSample(ac, theme, name);
    if (buf) playBuffer(ac, buf);
    else playSynth(ac, theme, name);
  });
}

/** Warm the sample cache (e.g. when the user turns sound on). */
export function preloadSounds() {
  const ac = audio();
  if (!ac) return;
  for (const theme of ['void', 'mochi'] as const) {
    for (const name of ['complete', 'delete', 'error', 'login', 'focusDone'] as const)
      void loadSample(ac, theme, name);
  }
}

interface Recipe {
  type: OscillatorType;
  from: number;
  to: number;
  dur: number;
  vol: number;
}

/** Fallbacks when no sample file exists. */
const RECIPES: Record<Theme, Record<Exclude<SoundName, 'login'>, Recipe>> = {
  // soft mechanical click / low "mrrp"
  void: {
    complete: { type: 'square', from: 2400, to: 1800, dur: 0.03, vol: 0.05 },
    delete: { type: 'triangle', from: 300, to: 120, dur: 0.12, vol: 0.08 },
    error: { type: 'sawtooth', from: 220, to: 160, dur: 0.22, vol: 0.05 },
    focusDone: { type: 'triangle', from: 520, to: 1040, dur: 0.45, vol: 0.08 },
  },
  // bubble pop / tiny "mew"
  mochi: {
    complete: { type: 'sine', from: 600, to: 1400, dur: 0.09, vol: 0.12 },
    delete: { type: 'sine', from: 500, to: 200, dur: 0.12, vol: 0.1 },
    error: { type: 'triangle', from: 900, to: 1300, dur: 0.18, vol: 0.08 },
    focusDone: { type: 'sine', from: 660, to: 1760, dur: 0.5, vol: 0.12 },
  },
};
