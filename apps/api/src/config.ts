import { z } from 'zod';

const DEV_SECRET = 'dev-only-secret-dev-only-secret-dev-only-secret-dev-only-secret!';

const EnvSchema = z
  .object({
    NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
    PORT: z.coerce.number().int().positive().default(4000),
    /** Empty in local dev → embedded MongoDB persisted to apps/api/.data */
    MONGODB_URI: z.string().optional(),
    JWT_SECRET: z.string().min(32).default(DEV_SECRET),
    COOKIE_NAME: z.string().min(1).default('purr_session'),
    SESSION_DAYS: z.coerce.number().int().positive().default(30),
    LOG_LEVEL: z.enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent']).optional(),
    /** Argon2id tuning (architecture.md §4). Record measured values in status.md. */
    ARGON2_MEMORY_KIB: z.coerce.number().int().positive().default(19_456),
    ARGON2_TIME_COST: z.coerce.number().int().positive().default(2),
    ARGON2_PARALLELISM: z.coerce.number().int().positive().default(1),
    /** Trust N proxy hops (web host rewrite) so req.ip is the client's IP. */
    TRUST_PROXY: z.coerce.number().int().nonnegative().default(1),
  })
  .transform((env) => ({
    ...env,
    MONGODB_URI: env.MONGODB_URI?.trim() ? env.MONGODB_URI.trim() : undefined,
  }))
  .superRefine((env, ctx) => {
    if (env.NODE_ENV === 'production') {
      if (env.JWT_SECRET === DEV_SECRET) {
        ctx.addIssue({ code: 'custom', path: ['JWT_SECRET'], message: 'set a real JWT_SECRET' });
      }
      if (!env.MONGODB_URI) {
        ctx.addIssue({ code: 'custom', path: ['MONGODB_URI'], message: 'required in production' });
      }
    }
  });

export type Config = z.infer<typeof EnvSchema>;

export function loadConfig(env: NodeJS.ProcessEnv = process.env): Config {
  const parsed = EnvSchema.safeParse(env);
  if (!parsed.success) {
    const msg = parsed.error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');
    throw new Error(`Invalid environment: ${msg}`);
  }
  return parsed.data;
}

export const config = loadConfig();
