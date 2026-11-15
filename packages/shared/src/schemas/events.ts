import * as z from 'zod/mini';
import { TaskIdSchema, TaskSchema } from './task.js';
import { MascotSchema, ThemeIdSchema } from './user.js';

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
]);
export type ServerEvent = z.infer<typeof ServerEventSchema>;
