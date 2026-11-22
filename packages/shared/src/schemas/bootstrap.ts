import * as z from 'zod/mini';
import { MeSchema, PartnerSchema } from './user.js';
import { TaskSchema } from './task.js';
import { FocusSessionSchema } from './focus.js';

export const BootstrapSchema = z.object({
  me: MeSchema,
  partner: PartnerSchema,
  tasks: z.object({ mine: z.array(TaskSchema), partner: z.array(TaskSchema) }),
  /** The last FOCUS_RETENTION_DAYS days of focus sessions, both users. */
  focus: z.object({ mine: z.array(FocusSessionSchema), partner: z.array(FocusSessionSchema) }),
  serverTime: z.string(),
});
export type Bootstrap = z.infer<typeof BootstrapSchema>;
