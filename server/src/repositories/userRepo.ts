import { User, type UserDoc } from "../models/User.js";
import type { UserDTO } from "../types/dto.js";

export function toUserDTO(doc: any): UserDTO {
  return {
    _id: String(doc._id),
    username: doc.username,
    displayName: doc.displayName ?? null,
    avatar: doc.avatar ?? null,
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
  create: (data: { username: string; email: string; passwordHash: string; displayName?: string }) =>
    User.create(data),
  findByEmail: (email: string) => User.findOne({ email: email.toLowerCase() }).lean(),
  findByEmailWithPassword: (email: string) =>
    User.findOne({ email: email.toLowerCase() }).select("+passwordHash"),
  updatePassword: (id: string, passwordHash: string) =>
    User.updateOne({ _id: id }, { $set: { passwordHash } }),
  updateProfile: (id: string, data: { displayName?: string | null; avatar?: string | null }) =>
    User.findByIdAndUpdate(id, { $set: data }, { new: true }).lean(),
  deleteById: (id: string) => User.findByIdAndDelete(id),
  touchLastSeen: (id: string) =>
    User.updateOne({ _id: id }, { $set: { lastSeenAt: new Date() } }),
};
