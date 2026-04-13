import { z } from "zod";

const objectId = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

// ─── Auth ───────────────────────────────────────────────────────
export const RegisterSchema = z.object({
  username: z.string().trim().min(2).max(32).regex(/^[a-zA-Z0-9_.-]+$/, "Letters, digits, _ . - only"),
  email: z.string().trim().email().max(254),
  password: z.string().min(6).max(128),
  displayName: z.string().trim().max(64).optional(),
});
export type RegisterInput = z.infer<typeof RegisterSchema>;

export const LoginSchema = z.object({
  username: z.string().trim().min(2).max(32),
  password: z.string().min(6).max(128),
});
export type LoginInput = z.infer<typeof LoginSchema>;

export const ForgotPasswordSchema = z.object({
  email: z.string().trim().email().max(254),
});
export type ForgotPasswordInput = z.infer<typeof ForgotPasswordSchema>;

export const ResetPasswordSchema = z.object({
  token: z.string().min(1),
  password: z.string().min(6).max(128),
});
export type ResetPasswordInput = z.infer<typeof ResetPasswordSchema>;

export const UpdateProfileSchema = z.object({
  displayName: z.string().trim().max(64).nullable().optional(),
  avatar: z.string().max(2_000_000).nullable().optional(),
});
export type UpdateProfileInput = z.infer<typeof UpdateProfileSchema>;

export const DeleteAccountSchema = z.object({
  password: z.string().min(1),
});
export type DeleteAccountInput = z.infer<typeof DeleteAccountSchema>;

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
  fileUrl: z.string().max(2_000_000).nullable().optional(),
  fileName: z.string().max(255).nullable().optional(),
  fileType: z.string().max(100).nullable().optional(),
  fileSize: z.number().int().max(10_000_000).nullable().optional(),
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

export const SearchMessagesSchema = z.object({
  q: z.string().trim().min(1).max(200),
  user: z.string().trim().max(32).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(20),
});
export type SearchMessagesInput = z.infer<typeof SearchMessagesSchema>;

export { objectId };
