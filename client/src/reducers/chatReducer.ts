import type { MessageDTO, ReactionDTO } from "../types/dto";
import type { UIMessage } from "../types/events";

/**
 * Chat state lives in a reducer because it has many independent mutations
 * (history load, optimistic add, ack, edit, delete, reaction toggle, prepend page).
 * A reducer keeps each transition explicit and easy to test.
 */

export interface ChatState {
  messages: UIMessage[];
  typingUsers: string[];
  presence: { userId: string; username: string }[];
  /** Cursor for the next "load older messages" call. */
  cursor: string | null;
  hasMore: boolean;
  loading: boolean;
  loadingMore: boolean;
  error: string | null;
}

export const initialChatState: ChatState = {
  messages: [],
  typingUsers: [],
  presence: [],
  cursor: null,
  hasMore: false,
  loading: false,
  loadingMore: false,
  error: null,
};

export type ChatAction =
  | { type: "load:start" }
  | { type: "load:success"; messages: MessageDTO[]; cursor: string | null }
  | { type: "load:error"; error: string }
  | { type: "loadMore:start" }
  | { type: "loadMore:success"; messages: MessageDTO[]; cursor: string | null }
  | { type: "loadMore:error" }
  | { type: "message:optimistic"; message: UIMessage }
  | { type: "message:ack"; clientId: string; message: MessageDTO }
  | { type: "message:incoming"; message: MessageDTO }
  | { type: "message:updated"; message: MessageDTO }
  | { type: "message:deleted"; messageId: string }
  | { type: "reactions:updated"; messageId: string; reactions: ReactionDTO[] }
  | { type: "typing:set"; users: string[] }
  | { type: "presence:set"; users: { userId: string; username: string }[] }
  | { type: "message:status"; messageId: string; status: "delivered" | "read" }
  | { type: "reset" };

function dedupeAppend(list: UIMessage[], msg: UIMessage): UIMessage[] {
  if (list.some((m) => m._id === msg._id)) return list;
  return [...list, msg];
}

export function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "load:start":
      return { ...state, loading: true, error: null };

    case "load:success":
      return {
        ...state,
        loading: false,
        error: null,
        messages: action.messages,
        cursor: action.cursor,
        hasMore: action.cursor !== null,
      };

    case "load:error":
      return { ...state, loading: false, error: action.error };

    case "loadMore:start":
      return { ...state, loadingMore: true };

    case "loadMore:success": {
      // Prepend older messages, dedupe by _id.
      const existing = new Set(state.messages.map((m) => m._id));
      const fresh = action.messages.filter((m) => !existing.has(m._id));
      return {
        ...state,
        loadingMore: false,
        messages: [...fresh, ...state.messages],
        cursor: action.cursor,
        hasMore: action.cursor !== null,
      };
    }

    case "loadMore:error":
      return { ...state, loadingMore: false };

    case "message:optimistic":
      return { ...state, messages: [...state.messages, action.message] };

    case "message:ack": {
      const idx = state.messages.findIndex((m) => m.clientId === action.clientId);
      if (idx === -1) {
        return { ...state, messages: dedupeAppend(state.messages, { ...action.message, status: "sent" }) };
      }
      const next = state.messages.slice();
      next[idx] = { ...action.message, status: "sent", clientId: action.clientId };
      return { ...state, messages: next };
    }

    case "message:incoming":
      return { ...state, messages: dedupeAppend(state.messages, action.message) };

    case "message:updated": {
      const idx = state.messages.findIndex((m) => m._id === action.message._id);
      if (idx === -1) return state;
      const next = state.messages.slice();
      next[idx] = { ...action.message, status: "sent" };
      return { ...state, messages: next };
    }

    case "message:deleted": {
      const idx = state.messages.findIndex((m) => m._id === action.messageId);
      if (idx === -1) return state;
      const next = state.messages.slice();
      next[idx] = { ...next[idx], deletedAt: new Date().toISOString(), body: "" };
      return { ...state, messages: next };
    }

    case "reactions:updated": {
      const idx = state.messages.findIndex((m) => m._id === action.messageId);
      if (idx === -1) return state;
      const next = state.messages.slice();
      next[idx] = { ...next[idx], reactions: action.reactions };
      return { ...state, messages: next };
    }

    case "typing:set":
      return { ...state, typingUsers: action.users };

    case "presence:set":
      return { ...state, presence: action.users };

    case "message:status": {
      const idx = state.messages.findIndex((m) => m._id === action.messageId);
      if (idx === -1) return state;
      const next = state.messages.slice();
      next[idx] = { ...next[idx], status: action.status };
      return { ...state, messages: next };
    }

    case "reset":
      return initialChatState;

    default:
      return state;
  }
}
