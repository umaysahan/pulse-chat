import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { useAuth } from "./AuthContext";
import { disconnectSocket, getSocket, type ChatSocket } from "../services/socket";
import type { ConnectionStatus } from "../types/events";

interface SocketContextValue {
  socket: ChatSocket | null;
  status: ConnectionStatus;
  /** Set of currently online userIds (global presence). */
  onlineUserIds: Set<string>;
}

const SocketContext = createContext<SocketContextValue | null>(null);

export function SocketProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [status, setStatus] = useState<ConnectionStatus>("idle");
  const [onlineUserIds, setOnlineUserIds] = useState<Set<string>>(new Set());

  // The socket only exists when there's a token. We deliberately re-create it
  // on logout/login so the JWT in the handshake is fresh.
  const socket = useMemo<ChatSocket | null>(() => {
    if (!token) {
      disconnectSocket();
      return null;
    }
    return getSocket(() => token);
  }, [token]);

  useEffect(() => {
    if (!socket) {
      setStatus("idle");
      setOnlineUserIds(new Set());
      return;
    }
    setStatus(socket.connected ? "connected" : "connecting");

    const onConnect = () => setStatus("connected");
    const onDisconnect = () => setStatus("disconnected");
    const onReconnectAttempt = () => setStatus("reconnecting");
    const onReconnect = () => setStatus("connected");
    const onConnectError = () => setStatus("reconnecting");
    const onPresenceGlobal = (p: { onlineUserIds: string[] }) =>
      setOnlineUserIds(new Set(p.onlineUserIds));

    socket.on("connect", onConnect);
    socket.on("disconnect", onDisconnect);
    socket.io.on("reconnect_attempt", onReconnectAttempt);
    socket.io.on("reconnect", onReconnect);
    socket.on("connect_error", onConnectError);
    socket.on("presence:global", onPresenceGlobal);

    return () => {
      socket.off("connect", onConnect);
      socket.off("disconnect", onDisconnect);
      socket.io.off("reconnect_attempt", onReconnectAttempt);
      socket.io.off("reconnect", onReconnect);
      socket.off("connect_error", onConnectError);
      socket.off("presence:global", onPresenceGlobal);
    };
  }, [socket]);

  const value = useMemo<SocketContextValue>(
    () => ({ socket, status, onlineUserIds }),
    [socket, status, onlineUserIds]
  );

  return <SocketContext.Provider value={value}>{children}</SocketContext.Provider>;
}

export function useSocket(): SocketContextValue {
  const ctx = useContext(SocketContext);
  if (!ctx) throw new Error("useSocket must be used inside <SocketProvider>");
  return ctx;
}
