import pino from "pino";
import { env } from "./env.js";

/**
 * Centralized structured logger.
 * Pretty output in dev, JSON in production (ready for log aggregators).
 */
export const logger = pino({
  level: env.LOG_LEVEL,
  base: { service: "rwc-server" },
  ...(env.NODE_ENV === "development" && {
    transport: {
      target: "pino-pretty",
      options: { colorize: true, translateTime: "HH:MM:ss.l", ignore: "pid,hostname,service" },
    },
  }),
});
