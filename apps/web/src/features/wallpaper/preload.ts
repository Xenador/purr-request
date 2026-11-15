import type { WallpaperSource } from './useWallpaperSource';

const kept = new Set<string>();
const holders: (HTMLImageElement | HTMLVideoElement)[] = [];

/**
 * Warm the browser cache for a wallpaper (WALL-02 AC2). `<link rel=preload
 * as=video>` is unreliable, so a detached <video preload=auto> is used.
 */
export function preloadWallpaper(src: WallpaperSource) {
  const poster = src.poster.avif ?? src.poster.jpg ?? src.poster.svg;
  if (poster && !kept.has(poster)) {
    kept.add(poster);
    const img = new Image();
    img.decoding = 'async';
    img.src = poster;
    holders.push(img);
  }
  const video = src.videos[0];
  if (video && !kept.has(video.src)) {
    kept.add(video.src);
    const v = document.createElement('video');
    v.preload = 'auto';
    v.muted = true;
    v.src = video.src;
    v.load();
    holders.push(v);
  }
}
