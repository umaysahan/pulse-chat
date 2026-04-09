import type { NextFunction, Request, Response } from "express";

/**
 * Wraps an async route handler so thrown errors propagate to the error middleware.
 * Removes the need for try/catch boilerplate in every route.
 */
export const asyncHandler =
  <T = unknown>(fn: (req: Request, res: Response, next: NextFunction) => Promise<T>) =>
  (req: Request, res: Response, next: NextFunction): void => {
    Promise.resolve(fn(req, res, next)).catch(next);
  };
