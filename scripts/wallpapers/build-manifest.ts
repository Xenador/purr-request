/**
 * W-042 — encode the product owner's wallpaper loops and write the manifest
 * (live-wallpapers.md §3).
 *
 *   pnpm wallpapers:build [--set default]
 *
 * Input:  wallpapers-src/<slot>.(mp4|mov|webm|gif|mkv)   (any resolution/format)
 *         wallpapers-src/<set>/<slot>.*                  (per-theme sets, optional)
 * Output: apps/web/public/wallpapers/<set>/<slot>/
 *           {1080,720}.<hash>.{webm,mp4}   — only resolutions ≤ the source (no upscaling)
 *           poster-1080.<hash>.{avif,jpg}, poster-720.<hash>.avif
 *         apps/web/src/features/wallpaper/wallpapers.manifest.json
 *
 * Audio is stripped, frame rate capped at 30, files are size-capped
 * (≤ 4 MB @1080, ≤ 1.5 MB @720, posters ≤ 200 KB). dominantColor / luminance /
 * scrimOpacity are measured from the poster. Uses ffmpeg-static / ffprobe-static.
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statSync,
  writeFileSync,
} from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const FFMPEG: string = require('ffmpeg-static');
const FFPROBE: string = require('ffprobe-static').path;

const SLOTS = ['morning', 'afternoon', 'evening', 'night'] as const;
type Slot = (typeof SLOTS)[number];
const EXTS = ['.mp4', '.mov', '.webm', '.gif', '.mkv', '.m4v'];

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const SRC = path.join(root, 'wallpapers-src');
const OUT = path.join(root, 'apps/web/public/wallpapers');
const MANIFEST = path.join(root, 'apps/web/src/features/wallpaper/wallpapers.manifest.json');

const RES = [
  { name: '1080', w: 1920, h: 1080, maxBytes: 4 * 1024 * 1024 },
  { name: '720', w: 1280, h: 720, maxBytes: 1.5 * 1024 * 1024 },
] as const;
const POSTER_MAX = 200 * 1024;

const warnings: string[] = [];
const warn = (m: string) => {
  warnings.push(m);
  console.warn(`  ⚠ ${m}`);
};

function ff(args: string[]) {
  execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    stdio: ['ignore', 'ignore', 'inherit'],
  });
}
function ffRaw(args: string[]): Buffer {
  return execFileSync(FFMPEG, ['-hide_banner', '-loglevel', 'error', ...args], {
    maxBuffer: 256 * 1024 * 1024,
  });
}

interface Probe {
  width: number;
  height: number;
  fps: number;
  duration: number;
  audio: boolean;
}
function probe(file: string): Probe {
  const json = JSON.parse(
    execFileSync(FFPROBE, [
      '-v',
      'error',
      '-show_streams',
      '-show_format',
      '-of',
      'json',
      file,
    ]).toString(),
  ) as {
    streams: { codec_type: string; width?: number; height?: number; r_frame_rate?: string }[];
    format: { duration?: string };
  };
  const v = json.streams.find((s) => s.codec_type === 'video');
  if (!v?.width || !v.height) throw new Error(`${file}: no video stream`);
  const [n, d] = (v.r_frame_rate ?? '30/1').split('/').map(Number);
  return {
    width: v.width,
    height: v.height,
    fps: n && d ? n / d : 30,
    duration: Number(json.format.duration ?? 0),
    audio: json.streams.some((s) => s.codec_type === 'audio'),
  };
}

const hash8 = (file: string) =>
  createHash('sha256').update(readFileSync(file)).digest('hex').slice(0, 8);
const size = (file: string) => statSync(file).size;
const kb = (n: number) => `${(n / 1024).toFixed(0)} KB`;

/** Move `tmp` to `<dir>/<base>.<hash>.<ext>` and return the manifest-relative path. */
function finalize(tmp: string, dir: string, base: string, ext: string, rel: string): string {
  const name = `${base}.${hash8(tmp)}.${ext}`;
  renameSync(tmp, path.join(dir, name));
  return `${rel}/${name}`;
}

/** Encode with CRF; if over the cap, retry with a bitrate targeted at 92% of the cap. */
function encodeCapped(
  input: string,
  out: string,
  codec: 'h264' | 'vp9',
  vf: string,
  maxBytes: number,
  duration: number,
) {
  const common = ['-i', input, '-an', '-vf', vf, '-pix_fmt', 'yuv420p'];
  const crf =
    codec === 'h264'
      ? [
          '-c:v',
          'libx264',
          '-preset',
          'slow',
          '-crf',
          '24',
          '-profile:v',
          'high',
          '-movflags',
          '+faststart',
        ]
      : [
          '-c:v',
          'libvpx-vp9',
          '-crf',
          '33',
          '-b:v',
          '0',
          '-row-mt',
          '1',
          '-deadline',
          'good',
          '-cpu-used',
          '2',
        ];
  ff([...common, ...crf, out]);
  if (size(out) <= maxBytes) return;
  const kbps = Math.floor((maxBytes * 0.92 * 8) / Math.max(duration, 1) / 1000);
  const capped =
    codec === 'h264'
      ? [
          '-c:v',
          'libx264',
          '-preset',
          'slow',
          '-b:v',
          `${kbps}k`,
          '-maxrate',
          `${kbps}k`,
          '-bufsize',
          `${kbps * 2}k`,
          '-movflags',
          '+faststart',
        ]
      : [
          '-c:v',
          'libvpx-vp9',
          '-b:v',
          `${kbps}k`,
          '-maxrate',
          `${kbps}k`,
          '-row-mt',
          '1',
          '-deadline',
          'good',
          '-cpu-used',
          '2',
        ];
  ff([...common, ...capped, out]);
  if (size(out) > maxBytes) warn(`${path.basename(out)} is ${kb(size(out))} (cap ${kb(maxBytes)})`);
}

/** Poster from the first frame; AVIF quality steps down until ≤ 200 KB. */
function poster(input: string, out: string, w: number, h: number, kind: 'avif' | 'jpg') {
  const vf = `scale=${w}:${h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${w}:${h}`;
  const tries = kind === 'avif' ? ['30', '36', '42', '50'] : ['3', '5', '8', '12'];
  for (const q of tries) {
    const codec =
      kind === 'avif'
        ? [
            '-c:v',
            'libaom-av1',
            '-still-picture',
            '1',
            '-crf',
            q,
            '-b:v',
            '0',
            '-cpu-used',
            '6',
            '-pix_fmt',
            'yuv420p',
          ]
        : ['-q:v', q];
    ff(['-i', input, '-frames:v', '1', '-vf', vf, ...codec, out]);
    if (size(out) <= POSTER_MAX) return;
  }
  warn(`${path.basename(out)} is ${kb(size(out))} (cap ${kb(POSTER_MAX)})`);
}

const srgbToLin = (c: number) => {
  const s = c / 255;
  return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
};
const relLum = (r: number, g: number, b: number) =>
  0.2126 * srgbToLin(r) + 0.7152 * srgbToLin(g) + 0.0722 * srgbToLin(b);
const hex = (n: number) => Math.round(n).toString(16).padStart(2, '0').toUpperCase();

/** Average colour + mean relative luminance of the poster's centre 60% (behind the column). */
function measure(img: string) {
  const W = 64;
  const H = 36;
  const raw = ffRaw([
    '-i',
    img,
    '-vf',
    `scale=${W}:${H}`,
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgb24',
    '-',
  ]);
  let r = 0,
    g = 0,
    b = 0,
    lum = 0,
    n = 0;
  for (let y = 0; y < H; y++) {
    for (let x = Math.floor(W * 0.2); x < Math.ceil(W * 0.8); x++) {
      const i = (y * W + x) * 3;
      const [R, G, B] = [raw[i]!, raw[i + 1]!, raw[i + 2]!];
      r += R;
      g += G;
      b += B;
      lum += relLum(R, G, B);
      n++;
    }
  }
  const luminance = lum / n;
  return {
    dominantColor: `#${hex(r / n)}${hex(g / n)}${hex(b / n)}`,
    luminance: Number(luminance.toFixed(3)),
    // Stronger scrim the further the backdrop is from mid-grey; the AA check
    // (scripts/wallpapers/check-contrast.ts) verifies the result per theme.
    scrimOpacity: Number(
      Math.min(0.5, Math.max(0.25, 0.25 + Math.abs(luminance - 0.4) * 0.5)).toFixed(2),
    ),
  };
}

/** Rough photosensitivity check: > 3 big luminance jumps within any 1 s window. */
function flashCheck(input: string, fps: number, label: string) {
  const W = 16;
  const H = 9;
  const rate = Math.min(30, Math.round(fps));
  const raw = ffRaw([
    '-i',
    input,
    '-vf',
    `fps=${rate},scale=${W}:${H}`,
    '-f',
    'rawvideo',
    '-pix_fmt',
    'gray',
    '-',
  ]);
  const frames: number[] = [];
  for (let i = 0; i + W * H <= raw.length; i += W * H) {
    let s = 0;
    for (let j = 0; j < W * H; j++) s += raw[i + j]!;
    frames.push(s / (W * H * 255));
  }
  const jumps = frames.map((v, i) => (i > 0 && Math.abs(v - frames[i - 1]!) > 0.2 ? 1 : 0));
  for (let i = 0; i + rate <= jumps.length; i++) {
    if (jumps.slice(i, i + rate).reduce((a: number, b) => a + b, 0) > 3) {
      warn(`${label}: possible flashing (> 3 flashes/s) — check for photosensitivity`);
      return;
    }
  }
}

function findSource(dir: string, slot: Slot): string | undefined {
  for (const ext of EXTS) {
    const f = path.join(dir, `${slot}${ext}`);
    if (existsSync(f)) return f;
  }
  return undefined;
}

interface Entry {
  sources: { src: string; type: string; width: number }[];
  poster: { avif?: string; jpg?: string; avif720?: string };
  dominantColor: string;
  luminance: number;
  scrimOpacity: number;
}

function buildSlot(set: string, slot: Slot, input: string): Entry {
  const p = probe(input);
  console.log(
    `• ${set}/${slot}: ${p.width}×${p.height} @ ${p.fps.toFixed(2)} fps, ${p.duration.toFixed(2)} s${p.audio ? ', audio (stripped)' : ''}`,
  );
  if (p.duration < 7.9 || p.duration > 20.5)
    warn(`${set}/${slot}: loop is ${p.duration.toFixed(1)} s (spec: 8–20 s)`);
  if (p.fps < 23.9 || p.fps > 60.1) warn(`${set}/${slot}: ${p.fps.toFixed(1)} fps (spec: 24–30)`);
  flashCheck(input, p.fps, `${set}/${slot}`);

  const rel = `${set}/${slot}`;
  const dir = path.join(OUT, set, slot);
  rmSync(dir, { recursive: true, force: true });
  mkdirSync(dir, { recursive: true });
  const tmp = (n: string) => path.join(dir, `_tmp.${n}`);
  const fpsFilter = p.fps > 30.5 ? ',fps=30' : '';

  const targets = RES.filter((r) => r.w <= p.width + 8 && r.h <= p.height + 8);
  if (targets.length === 0) targets.push(RES[1]); // tiny source: still make a 720 (upscaled) rendition
  if (!targets.some((r) => r.name === '1080'))
    warn(
      `${set}/${slot}: source is ${p.width}×${p.height}; no 1080p rendition (would be upscaled). Supply a 1080p source to add it.`,
    );

  const sources: Entry['sources'] = [];
  for (const r of targets) {
    const vf = `scale=${r.w}:${r.h}:force_original_aspect_ratio=increase:flags=lanczos,crop=${r.w}:${r.h}${fpsFilter}`;
    encodeCapped(input, tmp('webm'), 'vp9', vf, r.maxBytes, p.duration);
    const webm = finalize(tmp('webm'), dir, r.name, 'webm', rel);
    encodeCapped(input, tmp('mp4'), 'h264', vf, r.maxBytes, p.duration);
    const mp4 = finalize(tmp('mp4'), dir, r.name, 'mp4', rel);
    sources.push(
      { src: webm, type: 'video/webm', width: r.w },
      { src: mp4, type: 'video/mp4', width: r.w },
    );
    console.log(
      `    ${r.name}: webm ${kb(size(path.join(OUT, webm)))}, mp4 ${kb(size(path.join(OUT, mp4)))}`,
    );
  }

  // Posters at the best available resolution, plus a 720 AVIF for small screens.
  const big = targets[0]!;
  poster(input, tmp('avif'), big.w, big.h, 'avif');
  const avif = finalize(tmp('avif'), dir, `poster-${big.name}`, 'avif', rel);
  poster(input, tmp('jpg'), big.w, big.h, 'jpg');
  const jpgTmp = tmp('jpg');
  const stats = measure(jpgTmp);
  const jpg = finalize(jpgTmp, dir, `poster-${big.name}`, 'jpg', rel);
  let avif720: string | undefined;
  if (big.name !== '720') {
    poster(input, tmp('avif'), 1280, 720, 'avif');
    avif720 = finalize(tmp('avif'), dir, 'poster-720', 'avif', rel);
  }
  console.log(
    `    posters: avif ${kb(size(path.join(OUT, avif)))}, jpg ${kb(size(path.join(OUT, jpg)))} · luminance ${stats.luminance} · scrim ${stats.scrimOpacity}`,
  );

  // WebM first so browsers that support it pick the smaller file (§4.2).
  sources.sort((a, b) => b.width - a.width || (a.type === 'video/webm' ? -1 : 1));
  return { sources, poster: { avif, jpg, ...(avif720 ? { avif720 } : {}) }, ...stats };
}

// ---- main ----
if (!existsSync(SRC)) {
  console.error(
    `No ${path.relative(root, SRC)}/ folder. Put <slot>.mp4 files there (see live-wallpapers.md §6).`,
  );
  process.exit(1);
}
const sets: Record<string, Partial<Record<Slot, Entry>>> = {};
const setDirs = [
  { set: 'default', dir: SRC },
  ...readdirSync(SRC, { withFileTypes: true })
    .filter((d) => d.isDirectory() && ['void', 'mochi'].includes(d.name))
    .map((d) => ({ set: d.name, dir: path.join(SRC, d.name) })),
];
for (const { set, dir } of setDirs) {
  for (const slot of SLOTS) {
    const input = findSource(dir, slot);
    if (!input) {
      if (set === 'default')
        warn(`default/${slot}: no source found — this slot will use the gradient fallback`);
      continue;
    }
    (sets[set] ??= {})[slot] = buildSlot(set, slot, input);
  }
}
writeFileSync(MANIFEST, `${JSON.stringify({ version: 1, sets }, null, 2)}\n`);
console.log(`\nwrote ${path.relative(root, MANIFEST)}`);
if (warnings.length) console.log(`${warnings.length} warning(s) — see above.`);
