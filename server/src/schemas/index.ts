import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

// ─── Auth ───────────────────────────────────────────────────────
export const RegisterSchema = z.object({
  username: z.string().trim().min(2).max(32).regex(/^[a-zA-Z0-9_.-]+$/, "Letters, digits, _ . - only"),
  password: z.string().min(6).max(128),
  displayName: z.string().trim().max(64).optional(),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  username: z.string().trim().min(2).max(32),
  password: z.string().min(6).max(128),
});
export type LoginInput = z.infer<typeof LoginSchema>;

// ─── Rooms ──────────────────────────────────────────────────────
export const CreateRoomSchema = z.object({
  name: z.string().trim().min(1).max(60),
});
export type CreateRoomInput = z.infer<typeof CreateRoomSchema>;

export const OpenDmSchema = z.object({
  username: z.string().trim().min(2).max(32),
});
export type OpenDmInput = z.infer<typeof OpenDmSchema>;

// ─── Messages (REST) ────────────────────────────────────────────
export const ListMessagesQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(100).default(50),
  before: objectId.optional(), // cursor: messages older than this id
});
export type ListMessagesQuery = z.infer<typeof ListMessagesQuerySchema>;

// ─── Socket payloads ────────────────────────────────────────────
export const RoomJoinPayload = z.object({ roomId: objectId });
export const RoomLeavePayload = z.object({ roomId: objectId });

export const MessageSendPayload = z.object({
  roomId: objectId,
  body: z.string().trim().min(1).max(4000),
  clientId: z.string().min(1).max(64),
  replyTo: objectId.nullable().optional(),
});

export const MessageEditPayload = z.object({
  messageId: objectId,
  body: z.string().trim().min(1).max(4000),
});
export const MessageDeletePayload = z.object({ messageId: objectId });
export const ReactionTogglePayload = z.object({
  messageId: objectId,
  emoji: z.string().min(1).max(8),
});

export const TypingPayload = z.object({ roomId: objectId });
export const MarkReadPayload = z.object({ roomId: objectId });

export { objectId };
