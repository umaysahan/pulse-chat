import { useEffect, useLayoutEffect, useRef } from "react";
import type { UserDTO } from "../../types/dto";
import type { UIMessage } from "../../types/events";
import { MessageItem } from "./MessageItem";

interface Props {
  messages: UIMessage[];
  currentUser: UserDTO;
  hasMore: boolean;
  loadingMore: boolean;
  onLoadMore: () => void;
  onReply: (m: UIMessage) => void;
  onEdit: (id: string, body: string) => void;
  onDelete: (id: string) => void;
  onReact: (id: string, emoji: string) => void;
}

export function MessageList({
  messages,
  currentUser,
  hasMore,
  loadingMore,
  onLoadMore,
  onReply,
  onEdit,
  onDelete,
  onReact,
}: Props) {
  const containerRef = useRef<HTMLDivElement>(null);
  const lastIdRef = useRef<string | null>(null);
  const lastCountRef = useRef(messages.length);

  // Auto-scroll to bottom when a new message is appended (not when prepending old ones).
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const lastMsg = messages[messages.length - 1];
    if (!lastMsg) return;

    const grew = messages.length > lastCountRef.current;
    const newId = lastMsg._id !== lastIdRef.current;
    const distanceFromBottom = el.scrollHeight - el.scrollTop - el.clientHeight;

    // Scroll if user is near bottom OR this is the first render OR they sent the message.
    if (
      (grew && newId && distanceFromBottom < 200) ||
      lastIdRef.current === null ||
      lastMsg.username === currentUser.username
    ) {
      el.scrollTop = el.scrollHeight;
    }
    lastIdRef.current = lastMsg._id;
    lastCountRef.current = messages.length;
  }, [messages, currentUser.username]);

  // Infinite scroll up: when scrolled near top, load older.
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onScroll = () => {
      if (el.scrollTop < 80 && hasMore && !loadingMore) {
        const prevHeight = el.scrollHeight;
        onLoadMore();
        // Restore scroll after content prepends.
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            const newHeight = el.scrollHeight;
            el.scrollTop = newHeight - prevHeight;
          });
        });
      }
    };
    el.addEventListener("scroll", onScroll);
    return () => el.removeEventListener("scroll", onScroll);
  }, [hasMore, loadingMore, onLoadMore]);

  // Group consecutive messages by author for compact rendering.
  const grouped = messages.map((m, i) => {
    const prev = messages[i - 1];
    const groupedWithPrev =
      !!prev &&
      prev.username === m.username &&
      new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60 * 1000 &&
      !m.replyTo;
    return { msg: m, groupedWithPrev };
  });

  // Build a quick lookup for "reply targets" so reply previews can show body.
  const byId = new Map(messages.map((m) => [m._id, m]));

  return (
    <div className="message-list" ref={containerRef}>
      {hasMore && (
        <div className="load-more">
          {loadingMore ? "Loading older messages…" : "Scroll up to load older"}
        </div>
      )}
      {grouped.map(({ msg, groupedWithPrev }) => (
        <MessageItem
          key={msg._id}
          message={msg}
          replyTarget={msg.replyTo ? byId.get(msg.replyTo) ?? null : null}
          isMine={msg.authorId === currentUser._id || msg.username === currentUser.username}
          currentUserId={currentUser._id}
          grouped={groupedWithPrev}
          onReply={() => onReply(msg)}
          onEdit={onEdit}
          onDelete={onDelete}
          onReact={onReact}
        />
      ))}
    </div>
  );
}
