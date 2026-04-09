import { io, type Socket } from "socket.io-client";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "../types/events";

const SOCKET_URL = import.meta.env.VITE_SOCKET_URL ?? "http://localhost:4000";

export type ChatSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

let socket: ChatSocket | null = null;

/**
 * Singleton Socket.IO client. The token is read from a callback so the same
 * instance survives auth flows without manually re-binding the JWT.
 *
 * Reconnect strategy:
 *   - Built-in reconnection enabled, infinite attempts
 *   - 500 ms → 5 s exponential-ish backoff
 *   - On reconnect, room hooks re-emit `room:join` and refill via REST
 */
export function getSocket(getToken: () => string | null): ChatSocket {
  if (socket) return socket;
  socket = io(SOCKET_URL, {
    autoConnect: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5000,
    timeout: 10_000,
    transports: ["websocket", "polling"],
    auth: (cb) => cb({ token: getToken() ?? "" }),
  });
  return socket;
}

export function disconnectSocket(): void {
  socket?.disconnect();
  socket = null;
}
