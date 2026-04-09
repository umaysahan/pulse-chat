import { Schema, model, Types, type InferSchemaType } from "mongoose";

/**
 * Tracks the last message a user has read in a given room.
 * Used to compute unread badges in the sidebar.
 *
 * Composite (userId, roomId) unique — one row per user per room.
 */
const ReadReceiptSchema = new Schema(
  {
    userId: { type: Types.ObjectId, ref: "User", required: true },
    roomId: { type: Types.ObjectId, ref: "Room", required: true },
    lastReadAt: { type: Date, required: true, default: () => new Date() },
  },
  { timestamps: true }
);

ReadReceiptSchema.index({ userId: 1, roomId: 1 }, { unique: true });

export type ReadReceiptDoc = InferSchemaType<typeof ReadReceiptSchema> & { _id: unknown };
export const ReadReceipt = model("ReadReceipt", ReadReceiptSchema);
