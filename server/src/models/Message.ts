import { Schema, model, Types, type InferSchemaType } from "mongoose";

/**
 * A reaction is just (emoji, userId). Stored as a sub-array on the message.
 * For very high-traffic systems you'd split this out, but for chat-scale it's fine.
 */
const ReactionSchema = new Schema(
  {
    emoji: { type: String, required: true, maxlength: 8 },
    userId: { type: Types.ObjectId, ref: "User", required: true },
    username: { type: String, required: true },
  },
  { _id: false }
);

const MessageSchema = new Schema(
  {
    roomId: { type: Types.ObjectId, ref: "Room", required: true, index: true },
    authorId: { type: Types.ObjectId, ref: "User", required: true },
    /** Denormalized for read efficiency. Edits to a username are rare. */
    username: { type: String, required: true, trim: true, maxlength: 40 },

    body: { type: String, required: true, trim: true, maxlength: 4000 },

    /** Optional reply target. */
    replyTo: { type: Types.ObjectId, ref: "Message", default: null },

    /** Mention list (resolved usernames at send time). */
    mentions: [{ type: String }],

    /** Edit / soft-delete tracking. */
    editedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },

    reactions: { type: [ReactionSchema], default: [] },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

// Cursor pagination: "messages in room, descending by createdAt + _id".
MessageSchema.index({ roomId: 1, createdAt: -1, _id: -1 });

export type MessageDoc = InferSchemaType<typeof MessageSchema> & { _id: unknown };
export const Message = model("Message", MessageSchema);
