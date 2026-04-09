/**
 * Wire formats. These are the *only* shapes we send over HTTP/Socket.IO.
 * Mirrored at `client/src/types/dto.ts` — keep in sync by hand.
 */

export interface UserDTO {
  _id: string;
  username: string;
  displayName?: string | null;
  lastSeenAt: string;
}

export interface AuthResponseDTO {
  token: string;
  user: UserDTO;
}

export type RoomType = "channel" | "dm";

export interface RoomDTO {
  _id: string;
  type: RoomType;
  name: string | null;
  createdAt: string;
  lastMessageAt: string | null;
  lastMessagePreview: string;
  members: UserDTO[]; // hydrated for DMs / convenience
  /** Computed per-request for the calling user. */
  unreadCount?: number;
}

export interface ReactionDTO {
  emoji: string;
  userId: string;
  username: string;
}

export interface MessageDTO {
  _id: string;
  roomId: string;
  authorId: string;
  username: string;
  body: string;
  replyTo: string | null;
  mentions: string[];
  reactions: ReactionDTO[];
  editedAt: string | null;
  deletedAt: string | null;
  createdAt: string;
}

export interface MessagePageDTO {
  messages: MessageDTO[];
  nextCursor: string | null;
}

export interface PresenceDTO {
  roomId: string;
  users: { userId: string; username: string }[];
}

export interface TypingDTO {
  roomId: string;
  users: string[]; // usernames
}
