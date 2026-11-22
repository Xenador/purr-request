import * as z from 'zod/mini';
import {
  FOCUS_ACTIONS,
  FOCUS_PRESETS,
  FOCUS_STATUSES,
  FOCUS_TARGET_MAX,
  FOCUS_TARGET_MIN,
} from '../constants/focus.js';

/** Client-generated UUID (v7 in practice). */
export const FocusIdSchema = z.uuid();

/** IST calendar day, `YYYY-MM-DD`. */
export const DayKeySchema = z.string().check(
  z.regex(/^\d{4}-\d{2}-\d{2}$/, 'day must be YYYY-MM-DD'),
  z.refine((s) => {
    const d = new Date(`${s}T00:00:00Z`);
    return !Number.isNaN(d.getTime()) && d.toISOString().startsWith(s);
  }, 'day must be a real date'),
);

export const FocusPresetSchema = z.literal(FOCUS_PRESETS);
export const FocusStatusSchema = z.enum(FOCUS_STATUSES);
export const FocusActionNameSchema = z.enum(FOCUS_ACTIONS);
export const FocusTargetMinSchema = z
  .int()
  .check(
    z.gte(FOCUS_TARGET_MIN, `target must be at least ${FOCUS_TARGET_MIN} minutes`),
    z.lte(FOCUS_TARGET_MAX, `target must be at most ${FOCUS_TARGET_MAX} minutes`),
  );

export const FocusSessionSchema = z.object({
  id: FocusIdSchema,
  ownerId: z.string(),
  day: DayKeySchema,
  presetMin: FocusPresetSchema,
  startedAt: z.string(),
  pausedAt: z.nullable(z.string()),
  pausedMs: z.int().check(z.gte(0)),
  endedAt: z.nullable(z.string()),
  status: FocusStatusSchema,
  updatedAt: z.string(),
});
export type FocusSession = z.infer<typeof FocusSessionSchema>;

export const FocusStartSchema = z.strictObject({
  id: FocusIdSchema,
  day: DayKeySchema,
  presetMin: FocusPresetSchema,
  startedAt: z.iso.datetime(),
});
export type FocusStart = z.infer<typeof FocusStartSchema>;

export const FocusActionSchema = z.strictObject({
  action: FocusActionNameSchema,
  at: z.iso.datetime(),
});
export type FocusActionInput = z.infer<typeof FocusActionSchema>;

export const FocusTargetSchema = z.strictObject({ targetMin: FocusTargetMinSchema });
export type FocusTarget = z.infer<typeof FocusTargetSchema>;

export const FocusIdParamsSchema = z.object({ id: FocusIdSchema });
