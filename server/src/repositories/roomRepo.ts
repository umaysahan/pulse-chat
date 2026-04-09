import { Types } from "mongoose";
import { Room } from "../models/Room.js";
import { toUserDTO } from "./userRepo.js";
import type { RoomDTO } from "../types/dto.js";

export function toRoomDTO(doc: any, members: any[] = []): RoomDTO {
  return {
    _id: String(doc._id),
    type: doc.type,
    name: doc.name ?? null,
    createdAt: (doc.createdAt instanceof Date ? doc.createdAt : new Date(doc.createdAt)).toISOString(),
    lastMessageAt: doc.lastMessageAt
      ? new Date(doc.lastMessageAt).toISOString()
      : null,
    lastMessagePreview: doc.lastMessagePreview ?? "",
    members: members.map(toUserDTO),
  };
}

export const roomRepo = {
  findById: (id: string) => Room.findById(id).lean(),

  /** Public channels + DMs the user is a member of. */
  listForUser: (userId: string) =>
    Room.find({
      $or: [{ type: "channel" }, { type: "dm", members: new Types.ObjectId(userId) }],
    })
      .sort({ lastMessageAt: -1, createdAt: -1 })
      .lean(),

  createChannel: (name: string, createdBy: string) =>
    Room.create({
      type: "channel",
      name,
      createdBy: new Types.ObjectId(createdBy),
      members: [new Types.ObjectId(createdBy)],
    }),

  /** Find or create a DM room between exactly the two given user IDs. */
  upsertDm: async (userIdA: string, userIdB: string) => {
    const a = new Types.ObjectId(userIdA);
    const b = new Types.ObjectId(userIdB);
    const existing = await Room.findOne({
      type: "dm",
      members: { $all: [a, b], $size: 2 },
    });
    if (existing) return existing;
    return Room.create({ type: "dm", members: [a, b] });
  },

  addMember: (roomId: string, userId: string) =>
    Room.updateOne(
      { _id: roomId, type: "channel" },
      { $addToSet: { members: new Types.ObjectId(userId) } }
    ),

  updateLastMessage: (roomId: string, preview: string, at: Date) =>
    Room.updateOne(
      { _id: roomId },
      { $set: { lastMessagePreview: preview, lastMessageAt: at } }
    ),
};
