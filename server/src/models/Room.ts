import { Schema, model, Types, type InferSchemaType } from "mongoose";

/**
 * Rooms come in two flavors:
 *  - "channel": named, public, anyone can join
 *  - "dm":      unnamed, exactly two members, auto-created on first message
 */
const RoomSchema = new Schema(
  {
    type: { type: String, enum: ["channel", "dm"], required: true, default: "channel" },
    name: { type: String, trim: true, maxlength: 60 },
    /** Owner / creator (channels only). */
    createdBy: { type: Types.ObjectId, ref: "User" },
    /** Members — for DMs this is exactly 2; for channels it's everyone who joined. */
    members: [{ type: Types.ObjectId, ref: "User", index: true }],
    /** Denormalized last-message preview for the room list. */
    lastMessageAt: { type: Date, default: null, index: true },
    lastMessagePreview: { type: String, default: "" },
  },
  { timestamps: true }
);

// Channels: unique name. (DMs have no name.)
RoomSchema.index(
  { name: 1 },
  { unique: true, partialFilterExpression: { type: "channel", name: { $type: "string" } } }
);

export type RoomDoc = InferSchemaType<typeof RoomSchema> & { _id: unknown };
export const Room = model("Room", RoomSchema);
