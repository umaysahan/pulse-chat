import { Errors } from "../lib/errors.js";
import { messageRepo, toMessageDTO, toReactionDTO } from "../repositories/messageRepo.js";
import { roomRepo } from "../repositories/roomRepo.js";
import type { MessageDTO, MessagePageDTO, ReactionDTO } from "../types/dto.js";

const MENTION_RE = /(?:^|\s)@([a-zA-Z0-9_.-]{2,32})/g;

function extractMentions(body: string): string[] {
  const out = new Set<string>();
  for (const m of body.matchAll(MENTION_RE)) {
    if (m[1]) out.add(m[1]);
  }
  return [...out];
}

function previewOf(body: string): string {
  const trimmed = body.trim().replace(/\s+/g, " ");
  return trimmed.length > 80 ? trimmed.slice(0, 77) + "…" : trimmed;
}

export const messageService = {
  async listHistory(
    roomId: string,
    limit: number,
    before?: string
  ): Promise<MessagePageDTO> {
    const room = await roomRepo.findById(roomId);
    if (!room) throw Errors.notFound("Room not found");
    return messageRepo.listByRoom(roomId, limit, before);
  },

  async send(input: {
    roomId: string;
    userId: string;
    username: string;
    body: string;
    replyTo?: string | null;
  }): Promise<MessageDTO> {
    const room = await roomRepo.findById(input.roomId);
    if (!room) throw Errors.notFound("Room not found");

    if ((room as any).type === "dm") {
      const isMember = ((room as any).members ?? []).some(
        (m: any) => String(m) === input.userId
      );
      if (!isMember) throw Errors.forbidden("Not a member of this DM");
    }

    const mentions = extractMentions(input.body);
    const doc = await messageRepo.create({
      roomId: input.roomId,
      authorId: input.userId,
      username: input.username,
      body: input.body,
      replyTo: input.replyTo ?? null,
      mentions,
    });

    await roomRepo.updateLastMessage(input.roomId, previewOf(input.body), (doc as any).createdAt);
    return toMessageDTO(doc);
  },

  async edit(messageId: string, userId: string, body: string): Promise<MessageDTO> {
    const msg = await messageRepo.findById(messageId);
    if (!msg) throw Errors.notFound("Message not found");
    if (String((msg as any).authorId) !== userId) throw Errors.forbidden("Not your message");
    if ((msg as any).deletedAt) throw Errors.badRequest("Cannot edit a deleted message");
    const updated = await messageRepo.edit(messageId, body);
    return toMessageDTO(updated);
  },

  async remove(messageId: string, userId: string): Promise<MessageDTO> {
    const msg = await messageRepo.findById(messageId);
    if (!msg) throw Errors.notFound("Message not found");
    if (String((msg as any).authorId) !== userId) throw Errors.forbidden("Not your message");
    const updated = await messageRepo.softDelete(messageId);
    return toMessageDTO(updated);
  },

  async toggleReaction(
    messageId: string,
    userId: string,
    username: string,
    emoji: string
  ): Promise<{ reactions: ReactionDTO[]; roomId: string }> {
    const msg = await messageRepo.toggleReaction(messageId, userId, username, emoji);
    if (!msg) throw Errors.notFound("Message not found");
    return {
      reactions: ((msg as any).reactions ?? []).map(toReactionDTO),
      roomId: String((msg as any).roomId),
    };
  },
};
