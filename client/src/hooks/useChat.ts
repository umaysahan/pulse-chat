import { useCallback, useEffect, useReducer, useRef } from "react";
import { useAuth } from "../context/AuthContext";
import { useSocket } from "../context/SocketContext";
import { chatReducer, initialChatState } from "../reducers/chatReducer";
import { api } from "../services/api";
import type { MessageDTO, PresenceDTO, ReactionDTO, TypingDTO } from "../types/dto";
import type { UIMessage } from "../types/events";

const TYPING_STOP_DELAY_MS = 1500;

function uid(): string {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
}

interface QueuedMessage {
  roomId: string;
  body: string;
  clientId: string;
  replyTo: string | null;
  fileUrl?: string | null;
  fileName?: string | null;
  fileType?: string | null;
  fileSize?: number | null;
}

/**
 * Owns all chat-room state for the currently active room. Handles:
 *   - history fetch (cursor pagination)
 *   - live message stream (incoming, ack, edit, delete, reactions)
 *   - typing in/out
 *   - presence in the room
 *   - read receipts (mark as read on enter + on every new message)
 *   - reconnect refill: re-joins room and refetches the latest page
 *   - offline message queue: queues messages when disconnected, flushes on reconnect
 */
export function useChat(roomId: string | null) {
  const { user } = useAuth();
  const { socket, status } = useSocket();
  const [state, dispatch] = useReducer(chatReducer, initialChatState);

  const roomRef = useRef<string | null>(roomId);
  roomRef.current = roomId;

  // ─── Offline message queue ────────────────────────────────
  const offlineQueue = useRef<QueuedMessage[]>([]);

  // ─── Load latest page on room change ────────────────────────
  const loadInitial = useCallback(async (rid: string) => {
    dispatch({ type: "load:start" });
    try {
      const page = await api.getMessages(rid, { limit: 50 });
      dispatch({ type: "load:success", messages: page.messages, cursor: page.nextCursor });
      // Mark room as read after loading.
      await api.markRead(rid).catch(() => {});
    } catch (err) {
      dispatch({ type: "load:error", error: (err as Error).message });
    }
  }, []);

  // ─── Load older page (infinite scroll up) ───────────────────
  const loadMore = useCallback(async () => {
    const rid = roomRef.current;
    if (!rid || !state.cursor || state.loadingMore) return;
    dispatch({ type: "loadMore:start" });
    try {
      const page = await api.getMessages(rid, { limit: 50, before: state.cursor });
      dispatch({ type: "loadMore:success", messages: page.messages, cursor: page.nextCursor });
    } catch {
      dispatch({ type: "loadMore:error" });
    }
  }, [state.cursor, state.loadingMore]);

  // ─── Join room + load history ───────────────────────────────
  useEffect(() => {
    if (!roomId || !socket || !user) return;
    socket.emit("room:join", { roomId });
    void loadInitial(roomId);
    return () => {
      socket.emit("room:leave", { roomId });
      dispatch({ type: "reset" });
    };
  }, [roomId, socket, user, loadInitial]);

  // ─── Reconnect refill + flush offline queue ─────────────────
  useEffect(() => {
    if (status !== "connected") return;
    const rid = roomRef.current;
    if (!rid || !socket) return;
    socket.emit("room:join", { roomId: rid });
    void loadInitial(rid);

    // Flush offline queue
    if (offlineQueue.current.length > 0) {
      const queued = offlineQueue.current.splice(0);
      for (const msg of queued) {
        socket.emit("message:send", msg);
      }
    }
  }, [status, socket, loadInitial]);

  // ─── Live event subscriptions ───────────────────────────────
  useEffect(() => {
    if (!socket || !user) return;

    const isMine = (rid: string) => rid === roomRef.current;

    const onNew = (m: MessageDTO) => {
      if (!isMine(m.roomId)) return;
      dispatch({ type: "message:incoming", message: m });
      // Auto-mark as read since the user is looking at this room.
      socket.emit("read:mark", { roomId: m.roomId });
      // Emit delivered acknowledgement
      socket.emit("message:delivered", { messageId: m._id, roomId: m.roomId });
    };

    const onAck = ({ clientId, message }: { clientId: string; message: MessageDTO }) => {
      if (!isMine(message.roomId)) return;
      dispatch({ type: "message:ack", clientId, message });
    };

    const onUpdated = (m: MessageDTO) => {
      if (!isMine(m.roomId)) return;
      dispatch({ type: "message:updated", message: m });
    };

    const onDeleted = ({ messageId, roomId: rid }: { messageId: string; roomId: string }) => {
      if (!isMine(rid)) return;
      dispatch({ type: "message:deleted", messageId });
    };

    const onReactions = ({
      messageId,
      roomId: rid,
      reactions,
    }: {
      messageId: string;
      roomId: string;
      reactions: ReactionDTO[];
    }) => {
      if (!isMine(rid)) return;
      dispatch({ type: "reactions:updated", messageId, reactions });
    };

    const onTyping = ({ roomId: rid, users }: TypingDTO) => {
      if (!isMine(rid)) return;
      dispatch({ type: "typing:set", users: users.filter((u) => u !== user.username) });
    };

    const onPresence = ({ roomId: rid, users }: PresenceDTO) => {
      if (!isMine(rid)) return;
      dispatch({ type: "presence:set", users });
    };

    const onMessageStatus = ({ messageId, status: s }: { messageId: string; status: "delivered" | "read" }) => {
      dispatch({ type: "message:status", messageId, status: s });
    };

    socket.on("message:new", onNew);
    socket.on("message:ack", onAck);
    socket.on("message:updated", onUpdated);
    socket.on("message:deleted", onDeleted);
    socket.on("reaction:updated", onReactions);
    socket.on("typing:update", onTyping);
    socket.on("presence:update", onPresence);
    socket.on("message:status", onMessageStatus);

    return () => {
      socket.off("message:new", onNew);
      socket.off("message:ack", onAck);
      socket.off("message:updated", onUpdated);
      socket.off("message:deleted", onDeleted);
      socket.off("reaction:updated", onReactions);
      socket.off("typing:update", onTyping);
      socket.off("presence:update", onPresence);
      socket.off("message:status", onMessageStatus);
    };
  }, [socket, user]);

  // ─── Outgoing actions ───────────────────────────────────────
  const sendMessage = useCallback(
    (body: string, replyTo?: string | null, fileFields?: {
      fileUrl?: string | null;
      fileName?: string | null;
      fileType?: string | null;
      fileSize?: number | null;
    }) => {
      const rid = roomRef.current;
      if (!rid || !user) return;
      const trimmed = body.trim();
      if (!trimmed && !fileFields?.fileUrl) return;
      const clientId = uid();
      const optimistic: UIMessage = {
        _id: `local-${clientId}`,
        roomId: rid,
        authorId: user._id,
        username: user.username,
        body: trimmed,
        replyTo: replyTo ?? null,
        mentions: [],
        reactions: [],
        editedAt: null,
        deletedAt: null,
        createdAt: new Date().toISOString(),
        fileUrl: fileFields?.fileUrl ?? null,
        fileName: fileFields?.fileName ?? null,
        fileType: fileFields?.fileType ?? null,
        fileSize: fileFields?.fileSize ?? null,
        system: false,
        status: "pending",
        clientId,
      };
      dispatch({ type: "message:optimistic", message: optimistic });

      const payload = {
        roomId: rid,
        body: trimmed || (fileFields?.fileName ?? "file"),
        clientId,
        replyTo: replyTo ?? null,
        fileUrl: fileFields?.fileUrl ?? null,
        fileName: fileFields?.fileName ?? null,
        fileType: fileFields?.fileType ?? null,
        fileSize: fileFields?.fileSize ?? null,
      };

      if (socket && status === "connected") {
        socket.emit("message:send", payload);
      } else {
        offlineQueue.current.push(payload);
      }
    },
    [socket, user, status]
  );

  const sendFile = useCallback(
    (file: File, body?: string) => {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = reader.result as string;
        sendMessage(body ?? file.name, null, {
          fileUrl: dataUrl,
          fileName: file.name,
          fileType: file.type,
          fileSize: file.size,
        });
      };
      reader.readAsDataURL(file);
    },
    [sendMessage]
  );

  const editMessage = useCallback(
    (messageId: string, body: string) => {
      socket?.emit("message:edit", { messageId, body });
    },
    [socket]
  );

  const deleteMessage = useCallback(
    (messageId: string) => {
      socket?.emit("message:delete", { messageId });
    },
    [socket]
  );

  const toggleReaction = useCallback(
    (messageId: string, emoji: string) => {
      socket?.emit("reaction:toggle", { messageId, emoji });
    },
    [socket]
  );

  // ─── Outgoing typing notifications ──────────────────────────
  const typingTimer = useRef<number | null>(null);
  const typingActive = useRef(false);

  const notifyTyping = useCallback(() => {
    const rid = roomRef.current;
    if (!rid || !socket) return;
    if (!typingActive.current) {
      typingActive.current = true;
      socket.emit("typing:start", { roomId: rid });
    }
    if (typingTimer.current !== null) window.clearTimeout(typingTimer.current);
    typingTimer.current = window.setTimeout(() => {
      typingActive.current = false;
      socket.emit("typing:stop", { roomId: rid });
    }, TYPING_STOP_DELAY_MS);
  }, [socket]);

  useEffect(() => () => {
    if (typingTimer.current !== null) window.clearTimeout(typingTimer.current);
  }, []);

  return {
    ...state,
    loadMore,
    sendMessage,
    sendFile,
    editMessage,
    deleteMessage,
    toggleReaction,
    notifyTyping,
  };
}
