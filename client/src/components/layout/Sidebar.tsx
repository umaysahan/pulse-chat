import { useState } from "react";
import { useAuth } from "../../context/AuthContext";
import { useSocket } from "../../context/SocketContext";
import { useTheme } from "../../context/ThemeContext";
import { cx } from "../../lib/cx";
import { shortRelative } from "../../lib/format";
import type { RoomDTO } from "../../types/dto";
import { Avatar } from "../common/Avatar";

interface Props {
  rooms: RoomDTO[];
  loading: boolean;
  error: string | null;
  activeRoomId: string | null;
  onSelect: (room: RoomDTO) => void;
  onCreate: (name: string) => Promise<void>;
  onOpenDm: (username: string) => Promise<void>;
  onRetry: () => void;
}

export function Sidebar({
  rooms,
  loading,
  error,
  activeRoomId,
  onSelect,
  onCreate,
  onOpenDm,
  onRetry,
}: Props) {
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const { onlineUserIds } = useSocket();

  const [tab, setTab] = useState<"channel" | "dm">("channel");
  const [createName, setCreateName] = useState("");
  const [dmName, setDmName] = useState("");
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setBusy(true);
    try {
      if (tab === "channel") {
        const name = createName.trim();
        if (!name) return;
        await onCreate(name);
        setCreateName("");
      } else {
        const u = dmName.trim();
        if (!u) return;
        await onOpenDm(u);
        setDmName("");
      }
    } catch (err) {
      setFormError((err as Error).message);
    } finally {
      setBusy(false);
    }
  };

  const channels = rooms.filter((r) => r.type === "channel");
  const dms = rooms.filter((r) => r.type === "dm");

  const dmLabel = (room: RoomDTO): string => {
    const other = room.members.find((m) => m._id !== user?._id);
    return other?.displayName || other?.username || "Unknown";
  };

  const dmIsOnline = (room: RoomDTO): boolean => {
    const other = room.members.find((m) => m._id !== user?._id);
    return !!other && onlineUserIds.has(other._id);
  };

  return (
    <aside className="sidebar">
      <header className="sidebar-header">
        <div className="brand">
          <div className="brand-logo" />
          <div>
            <div className="brand-name">Pulse</div>
            <div className="brand-sub">real-time chat</div>
          </div>
        </div>
        <button className="theme-toggle" onClick={toggle} title="Toggle theme">
          {theme === "dark" ? "☀" : "☾"}
        </button>
      </header>

      <div className="user-row">
        <Avatar name={user?.username ?? "?"} size={36} online avatarUrl={user?.avatar} />
        <div className="user-meta">
          <div className="user-name">{user?.displayName || user?.username}</div>
          <div className="user-handle">@{user?.username}</div>
        </div>
        <button className="link" onClick={logout}>
          logout
        </button>
      </div>

      <div className="sidebar-tabs">
        <button
          className={cx(tab === "channel" && "active")}
          onClick={() => setTab("channel")}
        >
          # Channels
        </button>
        <button
          className={cx(tab === "dm" && "active")}
          onClick={() => setTab("dm")}
        >
          ✉ Direct
        </button>
      </div>

      <form className="create-row" onSubmit={submit}>
        {tab === "channel" ? (
          <input
            type="text"
            placeholder="New channel name…"
            value={createName}
            onChange={(e) => setCreateName(e.target.value)}
            disabled={busy}
          />
        ) : (
          <input
            type="text"
            placeholder="Username to DM…"
            value={dmName}
            onChange={(e) => setDmName(e.target.value)}
            disabled={busy}
          />
        )}
        <button type="submit" disabled={busy}>
          {tab === "channel" ? "+" : "→"}
        </button>
      </form>
      {formError && <div className="form-error">{formError}</div>}

      <div className="room-list">
        {loading && <div className="muted">Loading…</div>}
        {error && (
          <div className="error-state">
            <div>{error}</div>
            <button className="link" onClick={onRetry}>Retry</button>
          </div>
        )}

        {!loading && !error && tab === "channel" && (
          <ul>
            {channels.length === 0 && (
              <li className="muted small">No channels yet. Create one above.</li>
            )}
            {channels.map((room) => (
              <li
                key={room._id}
                className={cx("room-item", room._id === activeRoomId && "active")}
                onClick={() => onSelect(room)}
              >
                <span className="room-name">#{room.name}</span>
                <div className="room-meta">
                  {!!room.unreadCount && (
                    <span className="badge">{room.unreadCount}</span>
                  )}
                  <span className="time">{shortRelative(room.lastMessageAt)}</span>
                </div>
                {room.lastMessagePreview && (
                  <div className="room-preview">{room.lastMessagePreview}</div>
                )}
              </li>
            ))}
          </ul>
        )}

        {!loading && !error && tab === "dm" && (
          <ul>
            {dms.length === 0 && (
              <li className="muted small">No DMs yet. Start one above.</li>
            )}
            {dms.map((room) => (
              <li
                key={room._id}
                className={cx("room-item dm", room._id === activeRoomId && "active")}
                onClick={() => onSelect(room)}
              >
                <Avatar name={dmLabel(room)} size={32} online={dmIsOnline(room)} />
                <div className="dm-body">
                  <div className="dm-name">{dmLabel(room)}</div>
                  {room.lastMessagePreview && (
                    <div className="room-preview">{room.lastMessagePreview}</div>
                  )}
                </div>
                <div className="room-meta">
                  {!!room.unreadCount && <span className="badge">{room.unreadCount}</span>}
                  <span className="time">{shortRelative(room.lastMessageAt)}</span>
                </div>
              </li>
            ))}
          </ul>
        )}
      </div>
    </aside>
  );
}
