/**
 * Socket.IO event contract — mirror of `server/src/types/events.ts`.
 */
import type {
  MessageDTO,
  PresenceDTO,
  ReactionDTO,
  RoomDTO,
  TypingDTO,
  UserDTO,
} from "./dto";

export interface ClientToServerEvents {
  "room:join": (payload: { roomId: string }) => void;
  "room:leave": (payload: { roomId: string }) => void;

  "message:send": (payload: {
    roomId: string;
    body: string;
    clientId: string;
    replyTo?: string | null;
  }) => void;
  "message:edit": (payload: { messageId: string; body: string }) => void;
  "message:delete": (payload: { messageId: string }) => void;

  "reaction:toggle": (payload: { messageId: string; emoji: string }) => void;

  "typing:start": (payload: { roomId: string }) => void;
  "typing:stop": (payload: { roomId: string }) => void;

  "read:mark": (payload: { roomId: string }) => void;
  "message:delivered": (payload: { messageId: string; roomId: string }) => void;
}

export interface ServerToClientEvents {
  "message:new": (message: MessageDTO) => void;
  "message:ack": (payload: { clientId: string; message: MessageDTO }) => void;
  "message:updated": (message: MessageDTO) => void;
  "message:deleted": (payload: { messageId: string; roomId: string }) => void;

  "reaction:updated": (payload: {
    messageId: string;
    roomId: string;
    reactions: ReactionDTO[];
  }) => void;

  "typing:update": (payload: TypingDTO) => void;
  "presence:update": (payload: PresenceDTO) => void;
  "presence:global": (payload: { onlineUserIds: string[] }) => void;

  "read:update": (payload: { roomId: string; userId: string; lastReadAt: string }) => void;

  "room:created": (room: RoomDTO) => void;
  "room:updated": (room: RoomDTO) => void;

  "user:updated": (user: UserDTO) => void;

  "message:status": (payload: { messageId: string; status: "delivered" | "read" }) => void;
  error: (payload: { code: string; message: string }) => void;
}

export type ConnectionStatus =
  | "idle"
  | "connecting"
  | "connected"
  | "reconnecting"
  | "disconnected";

export interface UIMessage extends MessageDTO {
  status?: "pending" | "sent" | "delivered" | "read" | "failed";
  clientId?: string;
}
