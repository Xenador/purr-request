import * as z from 'zod/mini';
import { PASSWORD_MAX, USERNAME_MAX } from '../constants/limits.js';

export const LoginSchema = z.strictObject({
  username: z.string().check(z.trim(), z.toLowerCase(), z.minLength(1), z.maxLength(USERNAME_MAX)),
  password: z.string().check(z.minLength(1), z.maxLength(PASSWORD_MAX)),
});
export type Login = z.infer<typeof LoginSchema>;
