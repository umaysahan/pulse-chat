import { Schema, model, Types, type InferSchemaType } from "mongoose";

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
    username: { type: String, required: true, trim: true, maxlength: 40 },
    body: { type: String, required: true, trim: true, maxlength: 4000 },
    replyTo: { type: Types.ObjectId, ref: "Message", default: null },
    mentions: [{ type: String }],
    editedAt: { type: Date, default: null },
    deletedAt: { type: Date, default: null },
    reactions: { type: [ReactionSchema], default: [] },
    // File attachment (base64 data URL or external URL)
    fileUrl: { type: String, default: null, maxlength: 2_000_000 },
    fileName: { type: String, default: null, maxlength: 255 },
    fileType: { type: String, default: null, maxlength: 100 },
    fileSize: { type: Number, default: null },
    // System messages (AI responses, join notifications)
    system: { type: Boolean, default: false },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

MessageSchema.index({ roomId: 1, createdAt: -1, _id: -1 });
MessageSchema.index({ roomId: 1, body: "text" });

export type MessageDoc = InferSchemaType<typeof MessageSchema> & { _id: unknown };
export const Message = model("Message", MessageSchema);
