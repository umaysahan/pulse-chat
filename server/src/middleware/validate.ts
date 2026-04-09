import type { NextFunction, Request, Response } from "express";
import type { ZodSchema } from "zod";
import { Errors } from "../lib/errors.js";

type Source = "body" | "query" | "params";

/**
 * Validates a part of the request against a Zod schema and replaces it
 * with the parsed value, so handlers always work on typed data.
 */
export function validate(schema: ZodSchema, source: Source = "body") {
  return (req: Request, _res: Response, next: NextFunction): void => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      return next(
        Errors.badRequest("Validation failed", result.error.flatten().fieldErrors)
      );
    }
    (req as any)[source] = result.data;
    next();
  };
}
