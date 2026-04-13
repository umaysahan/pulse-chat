import { useEffect, useRef } from "react";
import { useSocket } from "../context/SocketContext";
import type { MessageDTO } from "../types/dto";

export function useNotifications() {
  const { socket } = useSocket();
  const permissionRef = useRef<NotificationPermission>("default");

  useEffect(() => {
    if ("Notification" in window) {
      permissionRef.current = Notification.permission;
      if (Notification.permission === "default") {
        Notification.requestPermission().then(p => { permissionRef.current = p; });
      }
    }
  }, []);

  useEffect(() => {
    if (!socket) return;
    const onNew = (m: MessageDTO) => {
      if (document.hasFocus()) return;
      if (permissionRef.current !== "granted") return;
      if (m.system) return;
      const n = new Notification(`${m.username} in Pulse`, {
        body: m.fileUrl ? `\u{1F4CE} ${m.fileName ?? "File"}` : m.body.slice(0, 100),
        tag: m._id,
        icon: "/favicon.ico",
      });
      n.onclick = () => { window.focus(); n.close(); };
    };
    socket.on("message:new", onNew);
    return () => { socket.off("message:new", onNew); };
  }, [socket]);
}
