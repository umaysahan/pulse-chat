import mongoose from "mongoose";
import { env } from "./env.js";
import { logger } from "./logger.js";

export async function connectDb(): Promise<void> {
  mongoose.set("strictQuery", true);
  mongoose.connection.on("error", (err) => logger.error({ err }, "[mongo] error"));
  mongoose.connection.on("disconnected", () => logger.warn("[mongo] disconnected"));
  await mongoose.connect(env.MONGODB_URI);
  logger.info({ uri: env.MONGODB_URI }, "[mongo] connected");
}

export async function disconnectDb(): Promise<void> {
  await mongoose.disconnect();
}
