import { useCallback, useEffect, useState } from "react";
import { AccountSettings } from "./components/auth/AccountSettings";
import { AuthScreen } from "./components/auth/AuthScreen";
import { ChatRoom } from "./components/chat/ChatRoom";
import { ConnectionBanner } from "./components/layout/ConnectionBanner";
import { Sidebar } from "./components/layout/Sidebar";
import { useAuth } from "./context/AuthContext";
import { useSocket } from "./context/SocketContext";
import { useNotifications } from "./hooks/useNotifications";
import { useRooms } from "./hooks/useRooms";
import { cx } from "./lib/cx";
import type { RoomDTO } from "./types/dto";

export function App() {
  const { user, loading: authLoading } = useAuth();
  const { socket } = useSocket();
  useNotifications();
  const rooms = useRooms();
  const [activeRoom, setActiveRoom] = useState<RoomDTO | null>(null);
  const [mobileShowSidebar, setMobileShowSidebar] = useState(true);
  const [showSettings, setShowSettings] = useState(false);

  useEffect(() => {
    if (!socket) return;
    const onAny = () => void rooms.refresh();
    socket.on("message:new", onAny);
    return () => { socket.off("message:new", onAny); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket]);

  const selectRoom = useCallback((room: RoomDTO) => {
    setActiveRoom(room);
    setMobileShowSidebar(false); // on mobile: entering a room hides sidebar
  }, []);

  const goBack = useCallback(() => {
    setMobileShowSidebar(true); // on mobile: back button shows sidebar
  }, []);

  if (authLoading) return <div className="full-loader">Loading\u2026</div>;
  if (!user) return <AuthScreen />;

  return (
    <div className={cx("app", !mobileShowSidebar && "mobile-chat-open")}>
      <ConnectionBanner />
      <button
        className="global-settings-btn"
        title="Account settings"
        onClick={() => setShowSettings(true)}
      >
        &#9881;
      </button>
      {showSettings && <AccountSettings onClose={() => setShowSettings(false)} />}
      <Sidebar
        rooms={rooms.rooms}
        loading={rooms.loading}
        error={rooms.error}
        activeRoomId={activeRoom?._id ?? null}
        onSelect={selectRoom}
        onCreate={async (name) => { const r = await rooms.createRoom(name); selectRoom(r); }}
        onOpenDm={async (username) => { const r = await rooms.openDm(username); selectRoom(r); }}
        onRetry={rooms.refresh}
      />
      <main className="main">
        {activeRoom ? (
          <ChatRoom key={activeRoom._id} room={activeRoom} onBack={goBack} />
        ) : (
          <div className="empty-state">
            <h2>Welcome, {user.displayName || user.username}</h2>
            <p>Pick a room on the left, or start a DM to get going.</p>
          </div>
        )}
      </main>
    </div>
  );
}
