import { useEffect, useState } from "react";
import { AuthScreen } from "./components/auth/AuthScreen";
import { ChatRoom } from "./components/chat/ChatRoom";
import { ConnectionBanner } from "./components/layout/ConnectionBanner";
import { Sidebar } from "./components/layout/Sidebar";
import { useAuth } from "./context/AuthContext";
import { useSocket } from "./context/SocketContext";
import { useRooms } from "./hooks/useRooms";
import type { RoomDTO } from "./types/dto";

export function App() {
  const { user, loading: authLoading } = useAuth();
  const { socket } = useSocket();
  const rooms = useRooms();
  const [activeRoom, setActiveRoom] = useState<RoomDTO | null>(null);

  // When a new message arrives anywhere, refresh the room list so previews
  // and unread counts stay accurate. Cheap because the endpoint is small.
  useEffect(() => {
    if (!socket) return;
    const onAny = () => void rooms.refresh();
    socket.on("message:new", onAny);
    return () => {
      socket.off("message:new", onAny);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [socket]);

  if (authLoading) {
    return <div className="full-loader">Loading…</div>;
  }

  if (!user) {
    return <AuthScreen />;
  }

  return (
    <div className="app">
      <ConnectionBanner />
      <Sidebar
        rooms={rooms.rooms}
        loading={rooms.loading}
        error={rooms.error}
        activeRoomId={activeRoom?._id ?? null}
        onSelect={setActiveRoom}
        onCreate={async (name) => {
          const r = await rooms.createRoom(name);
          setActiveRoom(r);
        }}
        onOpenDm={async (username) => {
          const r = await rooms.openDm(username);
          setActiveRoom(r);
        }}
        onRetry={rooms.refresh}
      />
      <main className="main">
        {activeRoom ? (
          <ChatRoom key={activeRoom._id} room={activeRoom} />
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
