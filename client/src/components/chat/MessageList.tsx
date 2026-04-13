import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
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
  const scrollRef = useRef<HTMLDivElement>(null);
  const prevCountRef = useRef(0);
  const didInitialScroll = useRef(false);
  const [showScrollBtn, setShowScrollBtn] = useState(false);

  function scrollToBottom(smooth = false) {
    const el = scrollRef.current;
    if (!el) return;
    if (smooth) {
      el.scrollTo({ top: el.scrollHeight, behavior: "smooth" });
    } else {
      el.scrollTop = el.scrollHeight;
    }
  }

  const checkScrollDistance = useCallback(() => {
    const el = scrollRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    setShowScrollBtn(dist > 300);
  }, []);

  // Initial scroll: always go to bottom after first render.
  useLayoutEffect(() => {
    if (!didInitialScroll.current && messages.length > 0) {
      // Double rAF ensures images/DOM fully laid out before measuring.
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          scrollToBottom(false);
          didInitialScroll.current = true;
        });
      });
    }
  }, [messages.length]);

  // On new messages: scroll to bottom if user is near bottom or sent it.
  useLayoutEffect(() => {
    if (!didInitialScroll.current) return;
    const el = scrollRef.current;
    if (!el || messages.length === 0) return;

    const added = messages.length > prevCountRef.current;
    if (added) {
      const lastMsg = messages[messages.length - 1];
      const isMine = lastMsg?.username === currentUser.username;
      const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (isMine || dist < 250) {
        requestAnimationFrame(() => scrollToBottom(true));
      }
    }
    prevCountRef.current = messages.length;
  }, [messages, currentUser.username]);

  // Infinite scroll up + scroll-to-bottom button visibility.
  useEffect(() => {
    const el = scrollRef.current;
    if (!el) return;
    const onScroll = () => {
      checkScrollDistance();
      if (el.scrollTop < 80 && hasMore && !loadingMore) {
        const prev = el.scrollHeight;
        onLoadMore();
        requestAnimationFrame(() => {
          requestAnimationFrame(() => {
            el.scrollTop = el.scrollHeight - prev;
          });
        });
      }
    };
    el.addEventListener("scroll", onScroll, { passive: true });
    return () => el.removeEventListener("scroll", onScroll);
  }, [hasMore, loadingMore, onLoadMore, checkScrollDistance]);

  const grouped = messages.map((m, i) => {
    const prev = messages[i - 1];
    const g =
      !!prev &&
      prev.username === m.username &&
      new Date(m.createdAt).getTime() - new Date(prev.createdAt).getTime() < 5 * 60_000 &&
      !m.replyTo;
    return { msg: m, grouped: g };
  });

  const byId = new Map(messages.map((m) => [m._id, m]));

  return (
    <div className="message-scroll-wrap">
    <div className="message-scroll" ref={scrollRef}>
      <div className="message-list">
        {hasMore && (
          <div className="load-more">
            {loadingMore ? "Loading older messages\u2026" : "Scroll up to load older"}
          </div>
        )}
        {grouped.map(({ msg, grouped: g }) => (
          <MessageItem
            key={msg._id}
            message={msg}
            replyTarget={msg.replyTo ? byId.get(msg.replyTo) ?? null : null}
            isMine={msg.authorId === currentUser._id || msg.username === currentUser.username}
            currentUserId={currentUser._id}
            grouped={g}
            onReply={() => onReply(msg)}
            onEdit={onEdit}
            onDelete={onDelete}
            onReact={onReact}
          />
        ))}
      </div>
    </div>
    {showScrollBtn && (
      <button
        className="scroll-to-bottom"
        onClick={() => scrollToBottom(true)}
        title="Scroll to bottom"
      >
        ↓
      </button>
    )}
    </div>
  );
}
