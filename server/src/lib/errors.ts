/**
 * Application errors. The HTTP error middleware unwraps these into structured
 * JSON responses; the realtime layer maps them to `error` events.
 */
export class AppError extends Error {
  constructor(
    public readonly status: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown
  ) {
    super(message);
    this.name = "AppError";
  }
}

export const Errors = {
  badRequest: (msg = "Bad request", details?: unknown) =>
    new AppError(400, "BAD_REQUEST", msg, details),
  unauthorized: (msg = "Unauthorized") => new AppError(401, "UNAUTHORIZED", msg),
  forbidden: (msg = "Forbidden") => new AppError(403, "FORBIDDEN", msg),
  notFound: (msg = "Not found") => new AppError(404, "NOT_FOUND", msg),
  conflict: (msg = "Conflict") => new AppError(409, "CONFLICT", msg),
  rateLimited: (msg = "Too many requests") => new AppError(429, "RATE_LIMITED", msg),
  internal: (msg = "Internal server error") => new AppError(500, "INTERNAL", msg),
};
