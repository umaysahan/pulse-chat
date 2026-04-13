import type { Server as HttpServer } from "http";
import { createAdapter } from "@socket.io/redis-adapter";
import IORedis from "ioredis";
import { Server as IOServer, type Socket } from "socket.io";
import { z } from "zod";
import { env } from "../config/env.js";
import { logger } from "../config/logger.js";
import { verifyToken } from "../lib/jwt.js";
import {
  MarkReadPayload,
  MessageDeletePayload,
  MessageEditPayload,
  MessageSendPayload,
  ReactionTogglePayload,
  RoomJoinPayload,
  RoomLeavePayload,
  TypingPayload,
  objectId,
} from "../schemas/index.js";
import { messageService } from "../services/messageService.js";
import { presence } from "../services/presenceService.js";
import { roomService } from "../services/roomService.js";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
  SocketData,
} from "../types/events.js";
import { typingTracker } from "./typingTracker.js";

type TypedSocket = Socket<ClientToServerEvents, ServerToClientEvents, {}, SocketData>;
type TypedIO = IOServer<ClientToServerEvents, ServerToClientEvents, {}, SocketData>;

/**
 * Wraps a handler so that any thrown error becomes a structured `error` event
 * back to the client. Schema validation lives at the boundary, business logic
 * throws AppErrors which we surface here.
 */
function safe<T>(socket: TypedSocket, fn: () => Promise<T>): Promise<T | void> {
  return fn().catch((err: any) => {
    const code = err?.code ?? "INTERNAL";
    const message = err?.message ?? "Internal error";
    socket.emit("error", { code, message });
    if (!err?.code) logger.error({ err }, "[ws] handler error");
  });
}

export async function createSocketServer(httpServer: HttpServer): Promise<TypedIO> {
  const io: TypedIO = new IOServer(httpServer, {
    cors: { origin: env.CLIENT_ORIGIN, credentials: true },
    maxHttpBufferSize: 5e6, // 5 MB — allows base64 file uploads
  });

  // ─── Optional Redis adapter for horizontal scaling ─────────────
  if (env.REDIS_URL && env.REDIS_URL.length > 0) {
    const pubClient = new IORedis(env.REDIS_URL);
    const subClient = pubClient.duplicate();
    io.adapter(createAdapter(pubClient as any, subClient as any));
    logger.info("[ws] using Redis adapter");
  } else {
    logger.info("[ws] using in-memory adapter (single instance)");
  }

  // ─── Handshake auth: every socket must present a JWT ───────────
  io.use((socket, next) => {
    try {
      const token =
        (socket.handshake.auth?.token as string | undefined) ??
        (socket.handshake.headers.authorization?.replace("Bearer ", "") ?? "");
      if (!token) return next(new Error("UNAUTHORIZED"));
      const payload = verifyToken(token);
      socket.data.userId = payload.sub;
      socket.data.username = payload.username;
      socket.data.joinedRooms = new Set();
      next();
    } catch {
      next(new Error("UNAUTHORIZED"));
    }
  });

  io.on("connection", (socket: TypedSocket) => {
    const { userId, username } = socket.data;
    logger.info({ socketId: socket.id, userId, username }, "[ws] connected");

    // Mark user globally online; broadcast change.
    const becameOnline = presence.connect(socket.id, userId, username);
    if (becameOnline) {
      io.emit("presence:global", { onlineUserIds: presence.getOnlineUserIds() });
    }

    // ─── Room join ────────────────────────────────────────────
    socket.on("room:join", (raw) =>
      safe(socket, async () => {
        const { roomId } = RoomJoinPayload.parse(raw);
        // Auth + DM membership check
        await roomService.getById(roomId, userId);
        await socket.join(roomId);
        socket.data.joinedRooms.add(roomId);
        const users = presence.joinRoom(socket.id, roomId, userId, username);
        io.to(roomId).emit("presence:update", { roomId, users });
      })
    );

    socket.on("room:leave", (raw) =>
      safe(socket, async () => {
        const { roomId } = RoomLeavePayload.parse(raw);
        await socket.leave(roomId);
        socket.data.joinedRooms.delete(roomId);
        const users = presence.leaveRoom(socket.id, roomId, userId);
        io.to(roomId).emit("presence:update", { roomId, users });
        const typingUsers = typingTracker.stop(roomId, username);
        io.to(roomId).emit("typing:update", { roomId, users: typingUsers });
      })
    );

    // ─── Message send ─────────────────────────────────────────
    socket.on("message:send", (raw) =>
      safe(socket, async () => {
        const payload = MessageSendPayload.parse(raw);
        const dto = await messageService.send({
          roomId: payload.roomId,
          userId,
          username,
          body: payload.body,
          replyTo: payload.replyTo ?? null,
          fileUrl: payload.fileUrl,
          fileName: payload.fileName,
          fileType: payload.fileType,
          fileSize: payload.fileSize,
        });

        // Stop typing for sender as soon as they send.
        const typingUsers = typingTracker.stop(payload.roomId, username);
        io.to(payload.roomId).emit("typing:update", { roomId: payload.roomId, users: typingUsers });

        // Ack sender (so they can swap in their optimistic message)
        socket.emit("message:ack", { clientId: payload.clientId, message: dto });
        // Broadcast to everyone else.
        socket.to(payload.roomId).emit("message:new", dto);

        // If it's an AI command, generate a response
        if (payload.body.startsWith("/ai")) {
          const aiDto = await messageService.handleAiCommand(payload.roomId, payload.body);
          io.to(payload.roomId).emit("message:new", aiDto);
        }
      })
    );

    // ─── Message edit / delete ────────────────────────────────
    socket.on("message:edit", (raw) =>
      safe(socket, async () => {
        const { messageId, body } = MessageEditPayload.parse(raw);
        const dto = await messageService.edit(messageId, userId, body);
        io.to(dto.roomId).emit("message:updated", dto);
      })
    );

    socket.on("message:delete", (raw) =>
      safe(socket, async () => {
        const { messageId } = MessageDeletePayload.parse(raw);
        const dto = await messageService.remove(messageId, userId);
        io.to(dto.roomId).emit("message:deleted", { messageId: dto._id, roomId: dto.roomId });
      })
    );

    // ─── Message delivered ─────────────────────────────────────
    socket.on("message:delivered", (raw) =>
      safe(socket, async () => {
        const { messageId, roomId } = z.object({ messageId: objectId, roomId: objectId }).parse(raw);
        // Notify the sender that their message was delivered
        socket.to(roomId).emit("message:status", { messageId, status: "delivered" });
      })
    );

    // ─── Reactions ────────────────────────────────────────────
    socket.on("reaction:toggle", (raw) =>
      safe(socket, async () => {
        const { messageId, emoji } = ReactionTogglePayload.parse(raw);
        const { reactions, roomId } = await messageService.toggleReaction(
          messageId,
          userId,
          username,
          emoji
        );
        io.to(roomId).emit("reaction:updated", { messageId, roomId, reactions });
      })
    );

    // ─── Typing ───────────────────────────────────────────────
    socket.on("typing:start", (raw) =>
      safe(socket, async () => {
        const { roomId } = TypingPayload.parse(raw);
        const users = typingTracker.start(roomId, username);
        io.to(roomId).emit("typing:update", { roomId, users });
      })
    );

    socket.on("typing:stop", (raw) =>
      safe(socket, async () => {
        const { roomId } = TypingPayload.parse(raw);
        const users = typingTracker.stop(roomId, username);
        io.to(roomId).emit("typing:update", { roomId, users });
      })
    );

    // ─── Read receipts ────────────────────────────────────────
    socket.on("read:mark", (raw) =>
      safe(socket, async () => {
        const { roomId } = MarkReadPayload.parse(raw);
        const at = await roomService.markRead(userId, roomId);
        io.to(roomId).emit("read:update", {
          roomId,
          userId,
          lastReadAt: at.toISOString(),
        });
      })
    );

    // ─── Disconnect ───────────────────────────────────────────
    socket.on("disconnect", () => {
      logger.info({ socketId: socket.id, userId }, "[ws] disconnected");
      // Notify all rooms the socket was in.
      for (const roomId of socket.data.joinedRooms) {
        const users = presence.leaveRoom(socket.id, roomId, userId);
        io.to(roomId).emit("presence:update", { roomId, users });
      }
      // Stop typing in all rooms.
      const typingUpdates = typingTracker.removeUserEverywhere(username);
      for (const u of typingUpdates) {
        io.to(u.roomId).emit("typing:update", { roomId: u.roomId, users: u.users });
      }
      const wentOffline = presence.disconnect(socket.id, userId);
      if (wentOffline) {
        io.emit("presence:global", { onlineUserIds: presence.getOnlineUserIds() });
      }
    });
  });

  return io;
}
