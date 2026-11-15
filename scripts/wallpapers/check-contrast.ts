/**
 * W-043 / WALL-03 / THEME-03 — automated WCAG AA check of text on glass over
 * every wallpaper poster × theme × time slot, desktop and mobile.
 *
 *   pnpm wallpapers:contrast            (exit 1 on any failure)
 *   pnpm wallpapers:contrast --solve    (also print the minimum passing glass alpha per case)
 *
 * For each case it rebuilds the real layer stack behind the task column:
 *   poster (cover-fit) → scrim (gradient profile from wallpaper.css, manifest
 *   scrimOpacity, theme --c-scrim) → slot tint (soft-light, --tint/--tint-opacity)
 *   → backdrop blur(20px) saturate(140%) → glass (--c-glass for that slot)
 *   [→ chip background for chip text]
 * and reports the WORST pixel contrast in the column area for each text token.
 * Tokens are read from apps/web/src/styles/themes/*.css, so this can't drift.
 *
 * Not modelled (all help or are negligible): the 3% noise overlay, the card's
 * second glass layer, the 1.04 parallax scale, video frames after the poster.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const FFMPEG: string = require('ffmpeg-static');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const web = path.join(root, 'apps/web');

type RGB = [number, number, number];
type RGBA = [number, number, number, number];
const SLOTS = ['morning', 'afternoon', 'evening', 'night'] as const;
const THEMES = ['void', 'mochi'] as const;
type Theme = (typeof THEMES)[number];
type Slot = (typeof SLOTS)[number];

// ---- theme tokens from CSS ----
function tokensFor(theme: Theme, slot: Slot): Record<string, string> {
  const css = readFileSync(path.join(web, `src/styles/themes/${theme}.css`), 'utf8').replace(
    /\/\*[\s\S]*?\*\//g,
    '',
  );
  const out: Record<string, string> = {};
  for (const [, sel, body] of css.matchAll(/([^{}]+)\{([^}]*)\}/g)) {
    const s = sel!.replace(/\s+/g, ' ').trim();
    const base = s === `[data-theme='${theme}']`;
    const forSlot = s.includes(`[data-slot='${slot}']`);
    if (!base && !forSlot) continue;
    for (const [, k, v] of body!.matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) out[k!] = v!.trim();
  }
  return out;
}

function parseColor(v: string): RGBA {
  const hex = v.match(/^#([0-9a-f]{6})$/i);
  if (hex) {
    const n = parseInt(hex[1]!, 16);
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255, 1];
  }
  const rgba = v.match(/^rgba?\(([^)]+)\)$/i);
  const parts = (rgba ? rgba[1]! : v).split(',').map((x) => Number(x.trim()));
  return [parts[0]!, parts[1]!, parts[2]!, parts[3] ?? 1];
}

// ---- colour maths ----
const lin = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const lum = (r: number, g: number, b: number) =>
  0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

function softLight(b: number, s: number) {
  const B = b / 255;
  const S = s / 255;
  const D = B <= 0.25 ? ((16 * B - 12) * B + 4) * B : Math.sqrt(B);
  const r = S <= 0.5 ? B - (1 - 2 * S) * B * (1 - B) : B + (2 * S - 1) * (D - B);
  return r * 255;
}

// ---- image pipeline ----
function decode(file: string, w: number, h: number): Float32Array {
  const raw = execFileSync(
    FFMPEG,
    [
      '-hide_banner',
      '-loglevel',
      'error',
      '-i',
      file,
      '-vf',
      `scale=${w}:${h}:force_original_aspect_ratio=increase,crop=${w}:${h}`,
      '-f',
      'rawvideo',
      '-pix_fmt',
      'rgb24',
      '-',
    ],
    { maxBuffer: 64 * 1024 * 1024 },
  );
  return Float32Array.from(raw);
}

function boxBlur(src: Float32Array, w: number, h: number, r: number) {
  const tmp = new Float32Array(src.length);
  const pass = (from: Float32Array, to: Float32Array, horizontal: boolean) => {
    const [outer, inner] = horizontal ? [h, w] : [w, h];
    for (let o = 0; o < outer; o++) {
      for (let c = 0; c < 3; c++) {
        const idx = (i: number) => (horizontal ? (o * w + i) * 3 + c : (i * w + o) * 3 + c);
        let acc = 0;
        for (let i = -r; i <= r; i++) acc += from[idx(Math.min(inner - 1, Math.max(0, i)))]!;
        for (let i = 0; i < inner; i++) {
          to[idx(i)] = acc / (2 * r + 1);
          acc += from[idx(Math.min(inner - 1, i + r + 1))]! - from[idx(Math.max(0, i - r))]!;
        }
      }
    }
  };
  for (let k = 0; k < 3; k++) {
    pass(src, tmp, true);
    pass(tmp, src, false);
  }
}

interface Layout {
  name: string;
  w: number;
  h: number;
  col: { x0: number; x1: number; y0: number; y1: number };
  mobile: boolean;
}
const LAYOUTS: Layout[] = [
  { name: 'desktop', w: 1440, h: 900, col: { x0: 360, x1: 1080, y0: 70, y1: 868 }, mobile: false },
  { name: 'mobile', w: 390, h: 844, col: { x0: 12, x1: 378, y0: 64, y1: 770 }, mobile: true },
];

/** What the glass panel sees through backdrop-filter: scrim, tint, blur(20px), saturate(140%). */
function backdrop(
  poster: string,
  t: Record<string, string>,
  scrim: number,
  L: Layout,
): Float32Array {
  const { w, h } = L;
  const img = decode(poster, w, h);
  const sc = parseColor(`rgb(${t['--c-scrim']})`);
  const tint = t['--tint'] && t['--tint'] !== 'transparent' ? parseColor(t['--tint']) : undefined;
  const tintOp = Number(t['--tint-opacity'] ?? 0);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 3;
      // scrim (wallpaper.css): horizontal profile, then a top fade on top of it; mobile = flat
      let aH = scrim;
      if (!L.mobile) {
        const fx = x / w;
        aH =
          fx < 0.3
            ? scrim * (0.35 + 0.65 * (fx / 0.3))
            : fx > 0.7
              ? scrim * (0.35 + 0.65 * ((1 - fx) / 0.3))
              : scrim;
      }
      const fy = y / h;
      const aV = L.mobile ? 0 : fy < 0.22 ? scrim * 0.9 * (1 - fy / 0.22) : 0;
      for (let c = 0; c < 3; c++) {
        let v = img[i + c]! * (1 - aH) + sc[c]! * aH;
        v = v * (1 - aV) + sc[c]! * aV;
        if (tint && tintOp > 0) v = v * (1 - tintOp) + softLight(v, tint[c]!) * tintOp;
        img[i + c] = v;
      }
    }
  }
  boxBlur(img, w, h, 20);
  for (let i = 0; i < img.length; i += 3) {
    // saturate(140%) (CSS filter matrix)
    const [r, gg, b] = [img[i]!, img[i + 1]!, img[i + 2]!];
    const s = 1.4;
    const sat: RGB = [
      (0.213 + 0.787 * s) * r + (0.715 - 0.715 * s) * gg + (0.072 - 0.072 * s) * b,
      (0.213 - 0.213 * s) * r + (0.715 + 0.285 * s) * gg + (0.072 - 0.072 * s) * b,
      (0.213 - 0.213 * s) * r + (0.715 - 0.715 * s) * gg + (0.072 + 0.928 * s) * b,
    ];
    for (let c = 0; c < 3; c++) img[i + c] = Math.min(255, Math.max(0, sat[c]!));
  }
  return img;
}

/** Worst-case contrast per check for a given glass colour/alpha over the column area. */
function evaluate(bg: Float32Array, t: Record<string, string>, L: Layout, glass: RGBA) {
  const chip = parseColor(t['--c-chip']!);
  return CHECKS.map((chk) => {
    const fg = parseColor(t[chk.token]!);
    const Lf = lum(fg[0], fg[1], fg[2]);
    let worst = Infinity;
    for (let y = L.col.y0; y < L.col.y1; y += 2) {
      for (let x = L.col.x0; x < L.col.x1; x += 2) {
        const i = (y * L.w + x) * 3;
        let r = bg[i]! * (1 - glass[3]) + glass[0] * glass[3];
        let g = bg[i + 1]! * (1 - glass[3]) + glass[1] * glass[3];
        let b = bg[i + 2]! * (1 - glass[3]) + glass[2] * glass[3];
        if (chk.onChip) {
          r = r * (1 - chip[3]) + chip[0] * chip[3];
          g = g * (1 - chip[3]) + chip[1] * chip[3];
          b = b * (1 - chip[3]) + chip[2] * chip[3];
        }
        worst = Math.min(worst, ratio(Lf, lum(r, g, b)));
      }
    }
    return { chk, worst, pass: worst >= chk.min };
  });
}
const SOLVE = process.argv.includes('--solve');

// ---- checks ----
interface Check {
  token: string;
  min: number;
  onChip?: boolean;
}
const CHECKS: Check[] = [
  { token: '--c-text', min: 4.5 },
  { token: '--c-text-muted', min: 4.5 },
  { token: '--c-accent', min: 4.5 },
  { token: '--c-accent-ui', min: 3 },
  { token: '--c-accent-2', min: 4.5, onChip: true },
  { token: '--c-warn', min: 4.5, onChip: true },
  { token: '--c-danger', min: 4.5, onChip: true },
  { token: '--c-mint', min: 4.5, onChip: true },
];

const manifest = JSON.parse(
  readFileSync(path.join(web, 'src/features/wallpaper/wallpapers.manifest.json'), 'utf8'),
) as {
  sets: Record<
    string,
    Partial<Record<Slot, { poster: { jpg?: string; avif?: string }; scrimOpacity: number }>>
  >;
};

let failures = 0;
const rows: string[] = [];
for (const theme of THEMES) {
  for (const slot of SLOTS) {
    const entry = manifest.sets[theme]?.[slot] ?? manifest.sets.default?.[slot];
    const posterRel = entry?.poster.jpg;
    if (!entry || !posterRel) {
      rows.push(`| ${theme} | ${slot} | — | no JPG poster to check | ⚠ |`);
      continue;
    }
    const t = tokensFor(theme, slot);
    for (const L of LAYOUTS) {
      const bg = backdrop(path.join(web, 'public/wallpapers', posterRel), t, entry.scrimOpacity, L);
      const glass = parseColor(t['--c-glass']!);
      const res = evaluate(bg, t, L, glass);
      const ok = res.every((r) => r.pass);
      failures += res.filter((r) => !r.pass).length;
      const results = res.map(
        ({ chk, worst, pass }) =>
          `${chk.token.replace('--c-', '')} ${worst.toFixed(2)}${pass ? '' : ` ✗(<${chk.min})`}`,
      );
      let solved = '';
      if (SOLVE) {
        let a = glass[3];
        while (
          a < 0.99 &&
          !evaluate(bg, t, L, [glass[0], glass[1], glass[2], a]).every((r) => r.pass)
        )
          a += 0.01;
        solved = ` · min glass α ${a >= 0.99 ? '>0.98' : a.toFixed(2)} (now ${glass[3]})`;
        if (process.argv.includes('--per-token')) {
          const per = CHECKS.map((chk, k) => {
            let x = 0.3;
            while (x < 0.99 && !evaluate(bg, t, L, [glass[0], glass[1], glass[2], x])[k]!.pass)
              x += 0.01;
            return `${chk.token.replace('--c-', '')}≥${x.toFixed(2)}`;
          });
          solved += ` [${per.join(' ')}]`;
        }
      }
      rows.push(
        `| ${theme} | ${slot} | ${L.name} | ${results.join(' · ')}${solved} | ${ok ? '✓' : '✗'} |`,
      );
    }
  }
  // Filled buttons: label on solid accent (no backdrop involved).
  const t = tokensFor(theme, 'afternoon');
  const a = parseColor(t['--c-accent']!);
  const on = parseColor(t['--c-on-accent']!);
  const r = ratio(lum(a[0], a[1], a[2]), lum(on[0], on[1], on[2]));
  if (r < 4.5) failures++;
  rows.push(
    `| ${theme} | — | filled button | on-accent on accent ${r.toFixed(2)} | ${r >= 4.5 ? '✓' : '✗'} |`,
  );
}

console.log('| theme | slot | layout | worst-case contrast in the task column | AA |');
console.log('|---|---|---|---|---|');
for (const r of rows) console.log(r);
console.log(failures ? `\n${failures} failing check(s).` : '\nAll text passes WCAG AA.');
process.exit(failures ? 1 : 0);
