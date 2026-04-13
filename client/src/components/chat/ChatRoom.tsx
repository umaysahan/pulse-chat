import { useMemo, useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import { useChat } from "../../hooks/useChat";
import type { RoomDTO } from "../../types/dto";
import { Avatar } from "../common/Avatar";
import { MessageInput } from "./MessageInput";
import { MessageList } from "./MessageList";
import { SearchPanel } from "./SearchPanel";
import { TypingIndicator } from "./TypingIndicator";

interface Props {
  room: RoomDTO;
  onBack?: () => void;
}

export function ChatRoom({ room, onBack }: Props) {
  const { user } = useAuth();
  const { onlineUserIds } = useSocket();
  const chat = useChat(room._id);
  const [replyTo, setReplyTo] = useState<{ id: string; username: string; body: string } | null>(null);
  const [showSearch, setShowSearch] = useState(false);

  const headerLabel = useMemo(() => {
    if (room.type === "channel") return `#${room.name ?? ""}`;
    const other = room.members.find((m) => m._id !== user?._id);
    return other?.displayName || other?.username || "Direct";
  }, [room, user]);

  const headerSub = useMemo(() => {
    if (room.type === "channel") {
      const n = chat.presence.length;
      return n === 0 ? "No one here yet" : `${n} online`;
    }
    const other = room.members.find((m) => m._id !== user?._id);
    if (!other) return "";
    return onlineUserIds.has(other._id) ? "Online" : "Offline";
  }, [room, chat.presence, user, onlineUserIds]);

  const handleSend = (body: string) => {
    chat.sendMessage(body, replyTo?.id ?? null);
    setReplyTo(null);
  };

  const handleSendFile = (file: File, body?: string) => {
    chat.sendFile(file, body);
    setReplyTo(null);
  };

  return (
    <div className="chat-room">
      <header className="chat-header">
        {onBack && (
          <button className="back-btn" onClick={onBack} title="Back to rooms">
            ←
          </button>
        )}
        {room.type === "dm" && (
          <Avatar
            name={headerLabel}
            size={36}
            online={onlineUserIds.has(
              room.members.find((m) => m._id !== user?._id)?._id ?? ""
            )}
          />
        )}
        <div>
          <h2>{headerLabel}</h2>
          <div className="chat-sub">{headerSub}</div>
        </div>

        {room.type === "channel" && chat.presence.length > 0 && (
          <div className="presence-stack">
            {chat.presence.slice(0, 5).map((p) => (
              <Avatar key={p.userId} name={p.username} size={26} />
            ))}
            {chat.presence.length > 5 && (
              <div className="presence-more">+{chat.presence.length - 5}</div>
            )}
          </div>
        )}

        <button
          className="search-btn"
          title="Search messages"
          onClick={() => setShowSearch((s) => !s)}
        >
          {"\u{1F50D}"}
        </button>

      </header>

      <div className="chat-content">
        <div className="chat-main">
          {chat.loading && <div className="muted center">Loading messages…</div>}
          {chat.error && <div className="error-state center">{chat.error}</div>}
          {!chat.loading && !chat.error && chat.messages.length === 0 && (
            <div className="empty-state-inline">
              <p>No messages yet. Be the first to say something 👋</p>
            </div>
          )}
          {!chat.loading && !chat.error && chat.messages.length > 0 && (
            <MessageList
              messages={chat.messages}
              currentUser={user!}
              hasMore={chat.hasMore}
              loadingMore={chat.loadingMore}
              onLoadMore={chat.loadMore}
              onReply={(m) => setReplyTo({ id: m._id, username: m.username, body: m.body })}
              onEdit={chat.editMessage}
              onDelete={chat.deleteMessage}
              onReact={chat.toggleReaction}
            />
          )}
          <TypingIndicator users={chat.typingUsers} />
          <MessageInput
            onSend={handleSend}
            onSendFile={handleSendFile}
            onTyping={chat.notifyTyping}
            replyTo={replyTo}
            onCancelReply={() => setReplyTo(null)}
          />
        </div>
        {showSearch && (
          <SearchPanel roomId={room._id} onClose={() => setShowSearch(false)} />
        )}
      </div>
    </div>
  );
}
