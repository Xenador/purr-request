import * as z from 'zod/mini';
import { MeSchema, PartnerSchema } from './user.js';
import { TaskSchema } from './task.js';

export const BootstrapSchema = z.object({
  me: MeSchema,
  partner: PartnerSchema,
  tasks: z.object({ mine: z.array(TaskSchema), partner: z.array(TaskSchema) }),
  serverTime: z.string(),
});
export type Bootstrap = z.infer<typeof BootstrapSchema>;
