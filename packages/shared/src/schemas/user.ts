import * as z from 'zod/mini';
import { MASCOTS, THEME_IDS } from '../constants/themes.js';
import { DISPLAY_NAME_MAX } from '../constants/limits.js';
import { FocusTargetMinSchema } from './focus.js';

export const ThemeIdSchema = z.enum(THEME_IDS);
export const MascotSchema = z.enum(MASCOTS);

const preferencesShape = {
  sound: z.boolean(),
  wallpaperMotion: z.enum(['auto', 'on', 'off']),
  reducedMotion: z.enum(['system', 'on', 'off']),
};

export const PreferencesSchema = z.object(preferencesShape);
export type Preferences = z.infer<typeof PreferencesSchema>;

export const DEFAULT_PREFERENCES: Preferences = {
  sound: false,
  wallpaperMotion: 'auto',
  reducedMotion: 'system',
};

export const MeSchema = z.object({
  id: z.string(),
  username: z.string(),
  displayName: z.string().check(z.maxLength(DISPLAY_NAME_MAX)),
  themeId: ThemeIdSchema,
  mascot: MascotSchema,
  preferences: PreferencesSchema,
  focusTargetMin: FocusTargetMinSchema,
});
export type Me = z.infer<typeof MeSchema>;

export const PartnerSchema = z.object({
  id: z.string(),
  displayName: z.string(),
  themeId: ThemeIdSchema,
  mascot: MascotSchema,
  focusTargetMin: FocusTargetMinSchema,
});
export type Partner = z.infer<typeof PartnerSchema>;

/** Public, unauthenticated shape that powers the cat picker. */
export const PublicUserSchema = z.object({
  username: z.string(),
  displayName: z.string(),
  themeId: ThemeIdSchema,
  mascot: MascotSchema,
});
export type PublicUser = z.infer<typeof PublicUserSchema>;
export const PublicUsersSchema = z.array(PublicUserSchema);

export const PreferencesPatchSchema = z.strictObject({
  themeId: z.optional(ThemeIdSchema),
  preferences: z.optional(z.partial(z.strictObject(preferencesShape))),
});
export type PreferencesPatch = z.infer<typeof PreferencesPatchSchema>;
