import { Types } from "mongoose";
import { ReadReceipt } from "../models/ReadReceipt.js";

export const readReceiptRepo = {
  upsert: (userId: string, roomId: string, at = new Date()) =>
    ReadReceipt.findOneAndUpdate(
      { userId: new Types.ObjectId(userId), roomId: new Types.ObjectId(roomId) },
      { $set: { lastReadAt: at } },
      { upsert: true, new: true }
    ),

  listForUser: (userId: string) =>
    ReadReceipt.find({ userId: new Types.ObjectId(userId) }).lean(),

  getOne: (userId: string, roomId: string) =>
    ReadReceipt.findOne({
      userId: new Types.ObjectId(userId),
      roomId: new Types.ObjectId(roomId),
    }).lean(),
};
