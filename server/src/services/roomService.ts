import { Errors } from "../lib/errors.js";
import { messageRepo } from "../repositories/messageRepo.js";
import { readReceiptRepo } from "../repositories/readReceiptRepo.js";
import { roomRepo, toRoomDTO } from "../repositories/roomRepo.js";
import { toUserDTO, userRepo } from "../repositories/userRepo.js";
import type { RoomDTO } from "../types/dto.js";

export const roomService = {
  async listForUser(userId: string): Promise<RoomDTO[]> {
    const rooms = await roomRepo.listForUser(userId);
    if (rooms.length === 0) return [];

    // Hydrate members for DM display labels.
    const memberIds = new Set<string>();
    for (const r of rooms) for (const m of (r as any).members ?? []) memberIds.add(String(m));
    const users = await userRepo.findManyByIds([...memberIds]);
    const userMap = new Map(users.map((u: any) => [String(u._id), u]));

    // Compute unread counts using ReadReceipts.
    const receipts = await readReceiptRepo.listForUser(userId);
    const lastReadByRoom = new Map(
      receipts.map((r: any) => [String(r.roomId), new Date(r.lastReadAt)])
    );

    const out: RoomDTO[] = [];
    for (const r of rooms) {
      const members = ((r as any).members ?? [])
        .map((m: any) => userMap.get(String(m)))
        .filter(Boolean);
      const dto = toRoomDTO(r, members);
      const lastRead = lastReadByRoom.get(dto._id);
      if (lastRead && dto.lastMessageAt && new Date(dto.lastMessageAt) > lastRead) {
        dto.unreadCount = await messageRepo.countSince(dto._id, lastRead);
      } else if (!lastRead && dto.lastMessageAt) {
        dto.unreadCount = await messageRepo.countSince(dto._id, new Date(0));
      } else {
        dto.unreadCount = 0;
      }
      out.push(dto);
    }
    return out;
  },

  async createChannel(name: string, userId: string): Promise<RoomDTO> {
    try {
      const room = await roomRepo.createChannel(name, userId);
      const creator = await userRepo.findById(userId);
      return toRoomDTO(room, creator ? [creator] : []);
    } catch (err: any) {
      if (err?.code === 11000) throw Errors.conflict("Room with that name already exists");
      throw err;
    }
  },

  async openDmWith(userId: string, otherUsername: string): Promise<RoomDTO> {
    const me = await userRepo.findById(userId);
    if (!me) throw Errors.unauthorized();
    if ((me as any).username === otherUsername) throw Errors.badRequest("Can't DM yourself");

    const other = await userRepo.findByUsername(otherUsername);
    if (!other) throw Errors.notFound("User not found");

    const room = await roomRepo.upsertDm(userId, String((other as any)._id));
    return toRoomDTO(room, [me, other]);
  },

  async getById(roomId: string, userId: string): Promise<RoomDTO> {
    const room = await roomRepo.findById(roomId);
    if (!room) throw Errors.notFound("Room not found");
    // DMs are restricted to members.
    if ((room as any).type === "dm") {
      const isMember = ((room as any).members ?? []).some((m: any) => String(m) === userId);
      if (!isMember) throw Errors.forbidden("Not a member of this DM");
    }
    const members = await userRepo.findManyByIds(((room as any).members ?? []).map(String));
    return toRoomDTO(room, members);
  },

  async markRead(userId: string, roomId: string): Promise<Date> {
    const at = new Date();
    await readReceiptRepo.upsert(userId, roomId, at);
    return at;
  },
};

export { toUserDTO };
