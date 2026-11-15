import { useSyncExternalStore } from 'react';
import type { ThemeId, TimeSlot } from '@purr/shared';
import { usePreferences } from '../auth/session';
import { assetUrl, entryFor, type WallpaperEntry } from './manifest';

interface NetworkInformation {
  saveData?: boolean;
  effectiveType?: string;
  addEventListener?: (t: string, cb: () => void) => void;
  removeEventListener?: (t: string, cb: () => void) => void;
}
const connection = () => (navigator as Navigator & { connection?: NetworkInformation }).connection;

function subscribeEnv(cb: () => void) {
  window.addEventListener('resize', cb);
  connection()?.addEventListener?.('change', cb);
  return () => {
    window.removeEventListener('resize', cb);
    connection()?.removeEventListener?.('change', cb);
  };
}
const envSnapshot = () => {
  const c = connection();
  const slow = c?.effectiveType ? /(^|-)(2g|3g)$/.test(c.effectiveType) : false;
  const small = window.innerWidth < 1280;
  const portrait = window.innerHeight > window.innerWidth && window.innerWidth < 768;
  return `${c?.saveData ? 1 : 0}${slow ? 1 : 0}${small ? 1 : 0}${portrait ? 1 : 0}`;
};

export interface WallpaperSource {
  entry: WallpaperEntry | undefined;
  /** Video sources to try (WebM before MP4), or [] for poster only. */
  videos: { src: string; type: string }[];
  poster: { avif?: string; jpg?: string; svg?: string };
  motion: boolean;
}

/** Decide set / motion / resolution / format (live-wallpapers.md §4.2). */
export function useWallpaperSource(theme: ThemeId, slot: TimeSlot): WallpaperSource {
  const env = useSyncExternalStore(subscribeEnv, envSnapshot, () => '0000');
  const setting = usePreferences()?.wallpaperMotion ?? 'auto';
  const saveData = env[0] === '1';
  const lowRes = env[1] === '1' || env[2] === '1' || saveData;
  const portrait = env[3] === '1';

  // Ignores OS reduced motion (D-029); only the user's own setting or Data Saver stop the video.
  const motion = !(setting === 'off' || saveData);
  return pickSources(entryFor(theme, slot), { motion, lowRes, portrait });
}

export function pickSources(
  entry: WallpaperEntry | undefined,
  opts: { motion: boolean; lowRes: boolean; portrait: boolean },
): WallpaperSource {
  const avif = opts.lowRes && entry?.poster.avif720 ? entry.poster.avif720 : entry?.poster.avif;
  const poster = {
    ...(avif ? { avif: assetUrl(avif) } : {}),
    ...(entry?.poster.jpg ? { jpg: assetUrl(entry.poster.jpg) } : {}),
    ...(entry?.poster.svg ? { svg: assetUrl(entry.poster.svg) } : {}),
  };
  if (!entry || !opts.motion) return { entry, videos: [], poster, motion: opts.motion };
  if (opts.portrait && entry.portrait) {
    return {
      entry,
      videos: [{ src: assetUrl(entry.portrait.src), type: entry.portrait.type }],
      poster,
      motion: true,
    };
  }
  const widths = [...new Set(entry.sources.map((s) => s.width))].sort((a, b) => a - b);
  const want = opts.lowRes ? widths[0] : widths[widths.length - 1];
  const videos = entry.sources
    .filter((s) => s.width === want)
    .sort((a, b) => (a.type.includes('webm') ? -1 : 0) - (b.type.includes('webm') ? -1 : 0))
    .map((s) => ({ src: assetUrl(s.src), type: s.type }));
  return { entry, videos, poster, motion: true };
}
