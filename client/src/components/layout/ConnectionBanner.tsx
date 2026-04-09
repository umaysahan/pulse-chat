import { useSocket } from "../../context/SocketContext";

const LABELS: Record<string, string> = {
  idle: "Idle",
  connecting: "Connecting…",
  connected: "Connected",
  reconnecting: "Reconnecting…",
  disconnected: "Disconnected",
};

export function ConnectionBanner() {
  const { status } = useSocket();
  if (status === "connected") return null;
  return (
    <div className={`connection-banner status-${status}`}>
      <span className="dot" />
      {LABELS[status]}
    </div>
  );
}
