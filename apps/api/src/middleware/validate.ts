import type { NextFunction, Request, Response } from 'express';
import type * as z from 'zod/mini';

type Part = 'body' | 'params' | 'query';

/**
 * Validate a request part with a shared Zod schema. The parsed value is stored
 * on `res.locals[part]` (Express 5 makes req.query read-only).
 */
export function validate(schema: z.ZodMiniType, part: Part = 'body') {
  return (req: Request, res: Response, next: NextFunction) => {
    const result = schema.safeParse(req[part] ?? {});
    if (!result.success) return next(result.error);
    res.locals[part] = result.data;
    next();
  };
}
