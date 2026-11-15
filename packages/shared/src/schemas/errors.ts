import * as z from 'zod/mini';

export const ERROR_CODES = [
  'VALIDATION_ERROR',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'NOT_FOUND',
  'CONFLICT',
  'RATE_LIMITED',
  'INTERNAL',
] as const;
export const ErrorCodeSchema = z.enum(ERROR_CODES);
export type ErrorCode = z.infer<typeof ErrorCodeSchema>;

export const ERROR_STATUS: Record<ErrorCode, number> = {
  VALIDATION_ERROR: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  CONFLICT: 409,
  RATE_LIMITED: 429,
  INTERNAL: 500,
};

export const ApiErrorBodySchema = z.object({
  error: z.object({
    code: ErrorCodeSchema,
    message: z.string(),
    details: z.optional(z.record(z.string(), z.string())),
    retryAfterSec: z.optional(z.int().check(z.nonnegative())),
  }),
});
export type ApiErrorBody = z.infer<typeof ApiErrorBodySchema>;

/** Validation error class thrown/returned by every shared schema (zod/mini). */
export const SchemaError = z.core.$ZodError;
export type SchemaError = z.core.$ZodError;
