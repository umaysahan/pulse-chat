import { User, type UserDoc } from "../models/User.js";
import type { UserDTO } from "../types/dto.js";

export function toUserDTO(doc: any): UserDTO {
  return {
    _id: String(doc._id),
    username: doc.username,
    displayName: doc.displayName ?? null,
    lastSeenAt: (doc.lastSeenAt instanceof Date ? doc.lastSeenAt : new Date(doc.lastSeenAt)).toISOString(),
  };
}

export const userRepo = {
  findById: (id: string) => User.findById(id).lean(),
  findByUsername: (username: string) => User.findOne({ username }).lean(),
  findByUsernameWithPassword: (username: string) =>
    User.findOne({ username }).select("+passwordHash"),
  findManyByIds: (ids: string[]) => User.find({ _id: { $in: ids } }).lean(),
  findManyByUsernames: (usernames: string[]) =>
    User.find({ username: { $in: usernames } }).lean(),
  create: (data: { username: string; passwordHash: string; displayName?: string }) =>
    User.create(data),
  touchLastSeen: (id: string) =>
    User.updateOne({ _id: id }, { $set: { lastSeenAt: new Date() } }),
};
