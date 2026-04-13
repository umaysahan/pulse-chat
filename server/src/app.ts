import cors from "cors";
import express, { type Express } from "express";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { errorHandler, notFoundHandler } from "./middleware/error.js";
import { apiLimiter } from "./middleware/rateLimit.js";
import { authRouter } from "./routes/auth.js";
import { roomsRouter } from "./routes/rooms.js";

export function createApp(): Express {
  const app = express();

  app.disable("x-powered-by");
  // Required behind a reverse proxy (Render, Fly, Heroku, etc.) so
  // express-rate-limit and req.ip see the real client IP, not the proxy.
  app.set("trust proxy", 1);

  // Security headers
  app.use(helmet());

  // In production, redirect HTTP → HTTPS
  if (env.NODE_ENV === "production") {
    app.use((req, res, next) => {
      if (req.headers["x-forwarded-proto"] !== "https") {
        return res.redirect(301, `https://${req.hostname}${req.originalUrl}`);
      }
      next();
    });
  }

  app.use(
    cors({
      origin: env.CLIENT_ORIGIN,
      credentials: true,
    })
  );
  app.use(express.json({ limit: "128kb" }));
  app.use(
    pinoHttp({
      logger,
      serializers: {
        req: (req) => ({ method: req.method, url: req.url }),
        res: (res) => ({ statusCode: res.statusCode }),
      },
      autoLogging: { ignore: (req) => req.url === "/api/health" },
    })
  );

  app.get("/api/health", (_req, res) => {
    res.json({ ok: true, uptime: process.uptime(), env: env.NODE_ENV });
  });

  app.use("/api", apiLimiter);
  app.use("/api/auth", authRouter);
  app.use("/api/rooms", roomsRouter);

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}
