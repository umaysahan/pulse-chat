import type {
  AuthResponseDTO,
  MessagePageDTO,
  RoomDTO,
  UserDTO,
} from "../types/dto";

const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000";

export class ApiError extends Error {
  constructor(public status: number, public code: string, message: string) {
    super(message);
  }
}

let tokenProvider: () => string | null = () => null;
export function setTokenProvider(fn: () => string | null) {
  tokenProvider = fn;
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const token = tokenProvider();
  const res = await fetch(`${API_URL}${path}`, {
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(init?.headers ?? {}),
    },
    ...init,
  });
  if (!res.ok) {
    let code = "ERROR";
    let message = `Request failed: ${res.status}`;
    try {
      const data = await res.json();
      if (data?.error?.message) message = data.error.message;
      if (data?.error?.code) code = data.error.code;
    } catch {
      /* ignore */
    }
    throw new ApiError(res.status, code, message);
  }
  // Some endpoints (e.g. 204) may have no body — guard against that.
  const text = await res.text();
  return text ? (JSON.parse(text) as T) : (undefined as unknown as T);
}

export const api = {
  // Auth
  register: (username: string, password: string, displayName?: string) =>
    request<AuthResponseDTO>("/api/auth/register", {
      method: "POST",
      body: JSON.stringify({ username, password, displayName }),
    }),
  login: (username: string, password: string) =>
    request<AuthResponseDTO>("/api/auth/login", {
      method: "POST",
      body: JSON.stringify({ username, password }),
    }),
  me: () => request<UserDTO>("/api/auth/me"),

  // Rooms
  listRooms: () => request<RoomDTO[]>("/api/rooms"),
  createRoom: (name: string) =>
    request<RoomDTO>("/api/rooms", {
      method: "POST",
      body: JSON.stringify({ name }),
    }),
  openDm: (username: string) =>
    request<RoomDTO>("/api/rooms/dm", {
      method: "POST",
      body: JSON.stringify({ username }),
    }),
  getRoom: (id: string) => request<RoomDTO>(`/api/rooms/${id}`),

  // Messages
  getMessages: (roomId: string, opts?: { limit?: number; before?: string }) => {
    const params = new URLSearchParams();
    if (opts?.limit) params.set("limit", String(opts.limit));
    if (opts?.before) params.set("before", opts.before);
    const qs = params.toString();
    return request<MessagePageDTO>(
      `/api/rooms/${roomId}/messages${qs ? `?${qs}` : ""}`
    );
  },

  // Read receipts
  markRead: (roomId: string) =>
    request<{ roomId: string; lastReadAt: string }>(
      `/api/rooms/${roomId}/read`,
      { method: "POST" }
    ),
};
