import * as z from 'zod/mini';
import { TaskIdSchema, TaskSchema } from './task.js';
import { MascotSchema, ThemeIdSchema } from './user.js';
import { FocusSessionSchema, FocusTargetMinSchema } from './focus.js';

/** Messages sent over SSE as JSON `data:` lines. Validated on the client. */
export const ServerEventSchema = z.discriminatedUnion('type', [
  z.object({ type: z.literal('task.upserted'), ownerId: z.string(), task: TaskSchema }),
  z.object({ type: z.literal('task.deleted'), ownerId: z.string(), id: TaskIdSchema }),
  z.object({
    type: z.literal('profile.updated'),
    ownerId: z.string(),
    themeId: ThemeIdSchema,
    mascot: MascotSchema,
  }),
  z.object({
    type: z.literal('focus.session.upserted'),
    ownerId: z.string(),
    session: FocusSessionSchema,
  }),
  z.object({
    type: z.literal('focus.target.updated'),
    ownerId: z.string(),
    targetMin: FocusTargetMinSchema,
  }),
]);
export type ServerEvent = z.infer<typeof ServerEventSchema>;
