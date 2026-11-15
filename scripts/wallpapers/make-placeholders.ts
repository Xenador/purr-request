/**
 * Generates the placeholder `default` wallpaper set (Q4): one original SVG poster
 * per time slot — a cozy developer room with a window, desk, monitor, plant and
 * a cat on the sill. The real loops replace these via build-manifest.ts.
 *
 *   pnpm tsx scripts/wallpapers/make-placeholders.ts
 *
 * Safe zone (centre 60%) is kept calm and low-contrast (live-wallpapers.md §3).
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

type Slot = 'morning' | 'afternoon' | 'evening' | 'night';

interface Palette {
  wallTop: string;
  wallBottom: string;
  skyTop: string;
  skyBottom: string;
  orb: string; // sun or moon
  orbY: number;
  orbGlow: string;
  floor: string;
  furniture: string;
  furnitureHi: string;
  screen: string;
  screenGlow: number;
  lamp: number; // lamp light opacity
  cat: string;
  catEye: string;
  plant: string;
  beam: number; // sunbeam opacity
  cityLights: number;
  stars: number;
}

const P: Record<Slot, Palette> = {
  morning: {
    wallTop: '#f4dcc8',
    wallBottom: '#e3bfa3',
    skyTop: '#ffd9a8',
    skyBottom: '#ffb4a2',
    orb: '#fff1c9',
    orbY: 520,
    orbGlow: '#ffe2a6',
    floor: '#b98a6c',
    furniture: '#8a6048',
    furnitureHi: '#a9775b',
    screen: '#2b2f45',
    screenGlow: 0.15,
    lamp: 0,
    cat: '#3a2f33',
    catEye: '#ffd27a',
    plant: '#6f9a6a',
    beam: 0.18,
    cityLights: 0,
    stars: 0,
  },
  afternoon: {
    wallTop: '#eef2f4',
    wallBottom: '#d6e2ea',
    skyTop: '#8fcbff',
    skyBottom: '#dff2ff',
    orb: '#fffbe8',
    orbY: 300,
    orbGlow: '#fff6c8',
    floor: '#b7a593',
    furniture: '#8c7563',
    furnitureHi: '#a68d79',
    screen: '#2b2f45',
    screenGlow: 0.1,
    lamp: 0,
    cat: '#4a4040',
    catEye: '#9be3a8',
    plant: '#5e9b62',
    beam: 0.28,
    cityLights: 0,
    stars: 0,
  },
  evening: {
    wallTop: '#6e4b62',
    wallBottom: '#3a2a42',
    skyTop: '#ff9f5a',
    skyBottom: '#6a3a74',
    orb: '#ffcf8a',
    orbY: 640,
    orbGlow: '#ff9f5a',
    floor: '#2c1f2e',
    furniture: '#2a1d2c',
    furnitureHi: '#3d2b3f',
    screen: '#38406a',
    screenGlow: 0.4,
    lamp: 0.55,
    cat: '#1d1520',
    catEye: '#ffc46b',
    plant: '#3e5a46',
    beam: 0,
    cityLights: 0.85,
    stars: 0,
  },
  night: {
    wallTop: '#1b1d3a',
    wallBottom: '#0e0f24',
    skyTop: '#070920',
    skyBottom: '#1e2152',
    orb: '#e8ecff',
    orbY: 290,
    orbGlow: '#8ea2ff',
    floor: '#0a0b1a',
    furniture: '#11122a',
    furnitureHi: '#1c1e3c',
    screen: '#3c5bd6',
    screenGlow: 0.7,
    lamp: 0.2,
    cat: '#05060f',
    catEye: '#7cffb2',
    plant: '#203a33',
    beam: 0,
    cityLights: 0.6,
    stars: 1,
  },
};

function svg(slot: Slot): string {
  const c = P[slot];
  const stars = Array.from({ length: 22 }, (_, i) => {
    const x = 175 + ((i * 97) % 350);
    const y = 215 + ((i * 53) % 330);
    const r = 1 + (i % 3) * 0.6;
    return `<circle cx="${x}" cy="${y}" r="${r}" fill="#fff" opacity="${(0.35 + (i % 4) * 0.15) * c.stars}"/>`;
  }).join('');
  const city = Array.from({ length: 14 }, (_, i) => {
    const x = 170 + i * 26;
    const h = 60 + ((i * 37) % 110);
    const lights = Array.from(
      { length: 3 },
      (_, j) =>
        `<rect x="${x + 6}" y="${700 - h + 14 + j * 22}" width="5" height="7" fill="#ffd27a" opacity="${c.cityLights * ((i + j) % 2 ? 0.9 : 0.4)}"/>`,
    ).join('');
    return `<rect x="${x}" y="${700 - h}" width="22" height="${h}" fill="${c.furniture}" opacity="${c.cityLights ? 0.9 : 0.25}"/>${lights}`;
  }).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1920 1080" preserveAspectRatio="xMidYMid slice">
<defs>
<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.wallTop}"/><stop offset="1" stop-color="${c.wallBottom}"/></linearGradient>
<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${c.skyTop}"/><stop offset="1" stop-color="${c.skyBottom}"/></linearGradient>
<radialGradient id="orb"><stop offset="0" stop-color="${c.orbGlow}" stop-opacity=".9"/><stop offset="1" stop-color="${c.orbGlow}" stop-opacity="0"/></radialGradient>
<radialGradient id="lamp" cx=".5" cy="0"><stop offset="0" stop-color="#ffcf8a" stop-opacity=".9"/><stop offset="1" stop-color="#ffcf8a" stop-opacity="0"/></radialGradient>
<radialGradient id="screen"><stop offset="0" stop-color="${c.screen}" stop-opacity=".9"/><stop offset="1" stop-color="${c.screen}" stop-opacity="0"/></radialGradient>
<linearGradient id="beam" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff6d8" stop-opacity="${c.beam}"/><stop offset="1" stop-color="#fff6d8" stop-opacity="0"/></linearGradient>
<clipPath id="win"><rect x="160" y="200" width="380" height="500" rx="6"/></clipPath>
</defs>
<rect width="1920" height="1080" fill="url(#wall)"/>
<g clip-path="url(#win)">
<rect x="160" y="200" width="380" height="500" fill="url(#sky)"/>
${stars}
<circle cx="420" cy="${c.orbY}" r="140" fill="url(#orb)"/>
<circle cx="420" cy="${c.orbY}" r="34" fill="${c.orb}"/>
${city}
</g>
<rect x="150" y="190" width="400" height="520" rx="10" fill="none" stroke="${c.furnitureHi}" stroke-width="20"/>
<rect x="340" y="200" width="10" height="500" fill="${c.furnitureHi}"/>
<rect x="160" y="440" width="380" height="10" fill="${c.furnitureHi}"/>
<rect x="120" y="706" width="460" height="22" rx="4" fill="${c.furnitureHi}"/>
<polygon points="540,700 1150,1080 560,1080 160,720" fill="url(#beam)"/>
<g transform="translate(410 640)" fill="${c.cat}">
<ellipse cx="0" cy="40" rx="44" ry="30"/>
<circle cx="-30" cy="0" r="24"/>
<polygon points="-50,-12 -46,-40 -30,-20"/>
<polygon points="-12,-12 -16,-40 -30,-20"/>
<path d="M40 52 C70 52 76 30 64 18" stroke="${c.cat}" stroke-width="9" fill="none" stroke-linecap="round"/>
<ellipse cx="-38" cy="0" rx="3.2" ry="4.2" fill="${c.catEye}"/>
<ellipse cx="-22" cy="0" rx="3.2" ry="4.2" fill="${c.catEye}"/>
</g>
<rect x="0" y="930" width="1920" height="150" fill="${c.floor}"/>
<rect x="1260" y="800" width="620" height="26" rx="6" fill="${c.furnitureHi}"/>
<rect x="1290" y="826" width="22" height="160" fill="${c.furniture}"/>
<rect x="1830" y="826" width="22" height="160" fill="${c.furniture}"/>
<ellipse cx="1560" cy="640" rx="320" ry="220" fill="url(#screen)" opacity="${c.screenGlow}"/>
<rect x="1420" y="560" width="300" height="190" rx="10" fill="${c.furniture}"/>
<rect x="1434" y="574" width="272" height="160" rx="4" fill="${c.screen}"/>
<g fill="#ffffff" opacity="${0.25 + c.screenGlow * 0.5}">
<rect x="1452" y="596" width="90" height="6" rx="3"/><rect x="1452" y="614" width="150" height="6" rx="3"/>
<rect x="1470" y="632" width="120" height="6" rx="3"/><rect x="1470" y="650" width="70" height="6" rx="3"/>
<rect x="1452" y="668" width="110" height="6" rx="3"/>
</g>
<rect x="1550" y="750" width="40" height="50" fill="${c.furniture}"/>
<rect x="1500" y="790" width="140" height="12" rx="4" fill="${c.furniture}"/>
<rect x="1380" y="770" width="110" height="18" rx="5" fill="${c.furnitureHi}"/>
<g transform="translate(1780 690)">
<ellipse cx="0" cy="-30" rx="160" ry="220" fill="url(#lamp)" opacity="${c.lamp}"/>
<path d="M-6 110 L-6 10 L-40 -20" stroke="${c.furniture}" stroke-width="8" fill="none"/>
<path d="M-70 -40 L-20 -50 L-30 -10 Z" fill="${c.furnitureHi}"/>
<rect x="-30" y="104" width="56" height="10" rx="3" fill="${c.furniture}"/>
</g>
<g transform="translate(1330 760)">
<rect x="-14" y="0" width="28" height="40" rx="5" fill="${c.furnitureHi}"/>
<path d="M14 10 q14 2 12 14 q-2 10 -12 8" stroke="${c.furnitureHi}" stroke-width="5" fill="none"/>
</g>
<g transform="translate(260 930)">
<path d="M-40 0 L40 0 L30 -70 L-30 -70 Z" fill="${c.furniture}"/>
<g fill="${c.plant}">
<ellipse cx="-20" cy="-110" rx="16" ry="48" transform="rotate(-22 -20 -110)"/>
<ellipse cx="18" cy="-118" rx="16" ry="52" transform="rotate(18 18 -118)"/>
<ellipse cx="0" cy="-140" rx="14" ry="58"/>
<ellipse cx="-44" cy="-86" rx="12" ry="36" transform="rotate(-48 -44 -86)"/>
<ellipse cx="44" cy="-90" rx="12" ry="36" transform="rotate(46 44 -90)"/>
</g>
</g>
</svg>
`;
}

const here = path.dirname(fileURLToPath(import.meta.url));
const out = path.resolve(here, '../../apps/web/public/wallpapers/default');
for (const slot of Object.keys(P) as Slot[]) {
  mkdirSync(path.join(out, slot), { recursive: true });
  writeFileSync(path.join(out, slot, 'poster.svg'), svg(slot));
  console.log(`wrote default/${slot}/poster.svg`);
}
