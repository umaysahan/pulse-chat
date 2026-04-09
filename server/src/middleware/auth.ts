import type { NextFunction, Request, Response } from "express";
import { Errors } from "../lib/errors.js";
import { verifyToken, type TokenPayload } from "../lib/jwt.js";

declare module "express-serve-static-core" {
  interface Request {
    auth?: TokenPayload;
  }
}

/**
 * Verifies a Bearer JWT and attaches the decoded payload to req.auth.
 * Always throws on failure — pair with `asyncHandler` if used inside async routes.
 */
export function requireAuth(req: Request, _res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header?.startsWith("Bearer ")) {
    return next(Errors.unauthorized("Missing bearer token"));
  }
  try {
    const token = header.slice("Bearer ".length).trim();
    req.auth = verifyToken(token);
    next();
  } catch (err) {
    next(err);
  }
}
