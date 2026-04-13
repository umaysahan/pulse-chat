/**
 * Wire types — mirror of `server/src/types/dto.ts`.
 * Kept in sync by hand. In production, extract to a shared workspace package.
 */

export interface UserDTO {
  _id: string;
  username: string;
  displayName?: string | null;
  avatar?: string | null;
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
  members: UserDTO[];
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
  fileUrl: string | null;
  fileName: string | null;
  fileType: string | null;
  fileSize: number | null;
  system: boolean;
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
  users: string[];
}

export interface SearchResultDTO {
  messages: MessageDTO[];
  total: number;
}
