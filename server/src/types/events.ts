import type { MessageDTO, PresenceDTO, ReactionDTO, TypingDTO, UserDTO } from "./dto.js";

export interface ClientToServerEvents {
  "room:join": (payload: { roomId: string }) => void;
  "room:leave": (payload: { roomId: string }) => void;
  "message:send": (payload: {
    roomId: string;
    body: string;
    clientId: string;
    replyTo?: string | null;
    fileUrl?: string | null;
    fileName?: string | null;
    fileType?: string | null;
    fileSize?: number | null;
  }) => void;
  "message:edit": (payload: { messageId: string; body: string }) => void;
  "message:delete": (payload: { messageId: string }) => void;
  "message:delivered": (payload: { messageId: string; roomId: string }) => void;
  "reaction:toggle": (payload: { messageId: string; emoji: string }) => void;
  "typing:start": (payload: { roomId: string }) => void;
  "typing:stop": (payload: { roomId: string }) => void;
  "read:mark": (payload: { roomId: string }) => void;
}

export interface ServerToClientEvents {
  "message:new": (message: MessageDTO) => void;
  "message:ack": (payload: { clientId: string; message: MessageDTO }) => void;
  "message:updated": (message: MessageDTO) => void;
  "message:deleted": (payload: { messageId: string; roomId: string }) => void;
  "message:status": (payload: { messageId: string; status: "delivered" | "read" }) => void;
  "reaction:updated": (payload: { messageId: string; roomId: string; reactions: ReactionDTO[] }) => void;
  "typing:update": (payload: TypingDTO) => void;
  "presence:update": (payload: PresenceDTO) => void;
  "presence:global": (payload: { onlineUserIds: string[] }) => void;
  "read:update": (payload: { roomId: string; userId: string; lastReadAt: string }) => void;
  "room:created": (room: import("./dto.js").RoomDTO) => void;
  "room:updated": (room: import("./dto.js").RoomDTO) => void;
  "user:updated": (user: UserDTO) => void;
  error: (payload: { code: string; message: string }) => void;
}

export interface SocketData {
  userId: string;
  username: string;
  joinedRooms: Set<string>;
}
