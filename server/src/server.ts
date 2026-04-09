import http from "http";
import { createApp } from "./app.js";
import { connectDb, disconnectDb } from "./config/db.js";
import { env } from "./config/env.js";
import { logger } from "./config/logger.js";
import { createSocketServer } from "./realtime/socket.js";

async function main() {
  await connectDb();

  const app = createApp();
  const httpServer = http.createServer(app);
  await createSocketServer(httpServer);

  httpServer.listen(env.PORT, () => {
    logger.info(
      { port: env.PORT, env: env.NODE_ENV, cors: env.CLIENT_ORIGIN },
      "[server] listening"
    );
  });

  const shutdown = async (signal: string) => {
    logger.warn({ signal }, "[server] shutting down");
    httpServer.close(async () => {
      await disconnectDb();
      process.exit(0);
    });
  };

  process.on("SIGINT", () => void shutdown("SIGINT"));
  process.on("SIGTERM", () => void shutdown("SIGTERM"));
}

main().catch((err) => {
  logger.fatal({ err }, "[server] fatal");
  process.exit(1);
});
