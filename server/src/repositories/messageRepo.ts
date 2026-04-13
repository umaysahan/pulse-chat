import { Types } from "mongoose";
import { Message } from "../models/Message.js";
import type { MessageDTO, ReactionDTO } from "../types/dto.js";

export function toReactionDTO(r: any): ReactionDTO {
  return { emoji: r.emoji, userId: String(r.userId), username: r.username };
}

export function toMessageDTO(doc: any): MessageDTO {
  return {
    _id: String(doc._id),
    roomId: String(doc.roomId),
    authorId: String(doc.authorId),
    username: doc.username,
    body: doc.deletedAt ? "" : doc.body,
    replyTo: doc.replyTo ? String(doc.replyTo) : null,
    mentions: doc.mentions ?? [],
    reactions: (doc.reactions ?? []).map(toReactionDTO),
    editedAt: doc.editedAt ? new Date(doc.editedAt).toISOString() : null,
    deletedAt: doc.deletedAt ? new Date(doc.deletedAt).toISOString() : null,
    createdAt: (doc.createdAt instanceof Date ? doc.createdAt : new Date(doc.createdAt)).toISOString(),
    fileUrl: doc.fileUrl ?? null,
    fileName: doc.fileName ?? null,
    fileType: doc.fileType ?? null,
    fileSize: doc.fileSize ?? null,
    system: doc.system ?? false,
  };
}

export const messageRepo = {
  findById: (id: string) => Message.findById(id),

  /**
   * Cursor-paginated history. `before` is the oldest message id the client
   * already has; we return messages strictly older than that. Returned in
   * ascending order so the client can prepend.
   */
  listByRoom: async (roomId: string, limit: number, before?: string) => {
    const query: Record<string, unknown> = { roomId: new Types.ObjectId(roomId) };
    if (before) {
      const beforeMsg = await Message.findById(before).select("createdAt").lean();
      if (beforeMsg) {
        query.$or = [
          { createdAt: { $lt: beforeMsg.createdAt } },
          { createdAt: beforeMsg.createdAt, _id: { $lt: new Types.ObjectId(before) } },
        ];
      }
    }
    const docs = await Message.find(query).sort({ createdAt: -1, _id: -1 }).limit(limit + 1).lean();
    const hasMore = docs.length > limit;
    const slice = hasMore ? docs.slice(0, limit) : docs;
    return {
      messages: slice.reverse().map(toMessageDTO),
      nextCursor: hasMore ? String(slice[0]._id) : null,
    };
  },

  countSince: (roomId: string, since: Date) =>
    Message.countDocuments({
      roomId: new Types.ObjectId(roomId),
      createdAt: { $gt: since },
    }),

  search: async (roomId: string, query: string, user?: string, limit = 20) => {
    const filter: Record<string, unknown> = {
      roomId: new Types.ObjectId(roomId),
      deletedAt: null,
      $text: { $search: query },
    };
    if (user) filter.username = user;
    const docs = await Message.find(filter, { score: { $meta: "textScore" } })
      .sort({ score: { $meta: "textScore" } })
      .limit(limit)
      .lean();
    return {
      messages: docs.map(toMessageDTO),
      total: docs.length,
    };
  },

  create: (data: {
    roomId: string;
    authorId: string;
    username: string;
    body: string;
    replyTo?: string | null;
    mentions: string[];
    fileUrl?: string | null;
    fileName?: string | null;
    fileType?: string | null;
    fileSize?: number | null;
    system?: boolean;
  }) =>
    Message.create({
      roomId: new Types.ObjectId(data.roomId),
      authorId: new Types.ObjectId(data.authorId),
      username: data.username,
      body: data.body,
      replyTo: data.replyTo ? new Types.ObjectId(data.replyTo) : null,
      mentions: data.mentions,
      fileUrl: data.fileUrl ?? null,
      fileName: data.fileName ?? null,
      fileType: data.fileType ?? null,
      fileSize: data.fileSize ?? null,
      system: data.system ?? false,
    }),

  edit: (id: string, body: string) =>
    Message.findByIdAndUpdate(
      id,
      { $set: { body, editedAt: new Date() } },
      { new: true }
    ),

  softDelete: (id: string) =>
    Message.findByIdAndUpdate(
      id,
      { $set: { deletedAt: new Date(), body: "" } },
      { new: true }
    ),

  /**
   * Toggle a reaction. If the user has already reacted with that emoji, remove it.
   * Otherwise add it. Returns the updated reactions array.
   */
  toggleReaction: async (messageId: string, userId: string, username: string, emoji: string) => {
    const msg = await Message.findById(messageId);
    if (!msg) return null;
    const uid = new Types.ObjectId(userId);
    const existingIdx = msg.reactions.findIndex(
      (r: any) => r.emoji === emoji && String(r.userId) === userId
    );
    if (existingIdx >= 0) {
      msg.reactions.splice(existingIdx, 1);
    } else {
      msg.reactions.push({ emoji, userId: uid, username } as any);
    }
    await msg.save();
    return msg;
  },
};
