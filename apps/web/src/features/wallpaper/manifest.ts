import * as z from 'zod/mini';
import { TIME_SLOTS, type ThemeId, type TimeSlot } from '@purr/shared';
import raw from './wallpapers.manifest.json';

/** live-wallpapers.md §3.2, plus optional `svg` posters / `ambient` for placeholder sets. */
const EntrySchema = z.object({
  sources: z._default(
    z.array(z.object({ src: z.string(), type: z.string(), width: z.number() })),
    [],
  ),
  portrait: z.optional(z.object({ src: z.string(), type: z.string() })),
  poster: z.object({
    avif: z.optional(z.string()),
    jpg: z.optional(z.string()),
    svg: z.optional(z.string()),
    /** 720p AVIF for small screens / low data. */
    avif720: z.optional(z.string()),
  }),
  ambient: z.optional(z.enum(['steam', 'dust', 'lamp', 'stars'])),
  dominantColor: z.string(),
  luminance: z.number().check(z.minimum(0), z.maximum(1)),
  scrimOpacity: z.number().check(z.minimum(0), z.maximum(1)),
});
export type WallpaperEntry = z.infer<typeof EntrySchema>;

const ManifestSchema = z.object({
  version: z.literal(1),
  sets: z.record(z.string(), z.partialRecord(z.enum(TIME_SLOTS), EntrySchema)),
});

export const manifest = ManifestSchema.parse(raw);

const BASE = (import.meta.env.VITE_WALLPAPER_BASE_URL ?? '/wallpapers').replace(/\/$/, '');
export const assetUrl = (p: string) => (/^https?:\/\//.test(p) ? p : `${BASE}/${p}`);

/** The theme's set, falling back to `default` per slot (WALL-05). */
export function entryFor(theme: ThemeId, slot: TimeSlot): WallpaperEntry | undefined {
  return manifest.sets[theme]?.[slot] ?? manifest.sets.default?.[slot];
}
