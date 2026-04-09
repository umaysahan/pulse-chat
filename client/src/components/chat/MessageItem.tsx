import { useState } from "react";
import { cx } from "../../lib/cx";
import { formatTime } from "../../lib/format";
import type { UIMessage } from "../../types/events";
import { Avatar } from "../common/Avatar";

interface Props {
  message: UIMessage;
  replyTarget: UIMessage | null;
  isMine: boolean;
  currentUserId: string;
  grouped: boolean;
  onReply: () => void;
  onEdit: (id: string, body: string) => void;
  onDelete: (id: string) => void;
  onReact: (id: string, emoji: string) => void;
}

const QUICK_EMOJI = ["👍", "❤", "😂", "🎉", "🚀", "👀"];

/**
 * Render message body with @mentions highlighted.
 */
function renderBody(body: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  const re = /(^|\s)(@[a-zA-Z0-9_.-]{2,32})/g;
  let lastIndex = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(body)) !== null) {
    const start = m.index + m[1].length;
    if (start > lastIndex) parts.push(body.slice(lastIndex, start));
    parts.push(
      <span key={parts.length} className="mention">
        {m[2]}
      </span>
    );
    lastIndex = start + m[2].length;
  }
  if (lastIndex < body.length) parts.push(body.slice(lastIndex));
  return parts;
}

interface ReactionGroup {
  emoji: string;
  count: number;
  mine: boolean;
}

function groupReactions(reactions: UIMessage["reactions"], userId: string): ReactionGroup[] {
  const map = new Map<string, ReactionGroup>();
  for (const r of reactions) {
    const cur = map.get(r.emoji) ?? { emoji: r.emoji, count: 0, mine: false };
    cur.count++;
    if (r.userId === userId) cur.mine = true;
    map.set(r.emoji, cur);
  }
  return [...map.values()];
}

export function MessageItem({
  message,
  replyTarget,
  isMine,
  currentUserId,
  grouped,
  onReply,
  onEdit,
  onDelete,
  onReact,
}: Props) {
  const [editing, setEditing] = useState(false);
  const [editText, setEditText] = useState(message.body);
  const [showPicker, setShowPicker] = useState(false);

  const reactionGroups = groupReactions(message.reactions, currentUserId);

  const submitEdit = () => {
    const trimmed = editText.trim();
    if (trimmed && trimmed !== message.body) {
      onEdit(message._id, trimmed);
    }
    setEditing(false);
  };

  return (
    <div
      className={cx(
        "message-row",
        isMine && "mine",
        grouped && "grouped",
        message.status === "pending" && "pending"
      )}
    >
      {!grouped && (
        <Avatar name={message.username} size={36} className="message-avatar" />
      )}
      <div className="message-content">
        {!grouped && (
          <div className="message-header">
            <span className="author">{isMine ? "You" : message.username}</span>
            <span className="time">{formatTime(message.createdAt)}</span>
            {message.editedAt && <span className="edited">(edited)</span>}
          </div>
        )}

        {replyTarget && (
          <div className="reply-quote">
            <span className="reply-author">@{replyTarget.username}</span>
            <span className="reply-body">
              {replyTarget.deletedAt ? "(deleted)" : replyTarget.body}
            </span>
          </div>
        )}

        {message.deletedAt ? (
          <div className="message-bubble deleted">message deleted</div>
        ) : editing ? (
          <div className="message-bubble editing">
            <input
              autoFocus
              value={editText}
              onChange={(e) => setEditText(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") submitEdit();
                if (e.key === "Escape") setEditing(false);
              }}
            />
            <div className="edit-actions">
              <button onClick={submitEdit}>Save</button>
              <button className="link" onClick={() => setEditing(false)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="message-bubble">{renderBody(message.body)}</div>
        )}

        {reactionGroups.length > 0 && (
          <div className="reaction-row">
            {reactionGroups.map((g) => (
              <button
                key={g.emoji}
                className={cx("reaction-chip", g.mine && "mine")}
                onClick={() => onReact(message._id, g.emoji)}
              >
                <span>{g.emoji}</span>
                <span className="count">{g.count}</span>
              </button>
            ))}
          </div>
        )}

        {!message.deletedAt && !editing && (
          <div className="message-actions">
            <button title="React" onClick={() => setShowPicker((s) => !s)}>
              😊
            </button>
            <button title="Reply" onClick={onReply}>
              ↩
            </button>
            {isMine && (
              <>
                <button title="Edit" onClick={() => setEditing(true)}>
                  ✎
                </button>
                <button title="Delete" onClick={() => onDelete(message._id)}>
                  🗑
                </button>
              </>
            )}
            {showPicker && (
              <div className="emoji-picker">
                {QUICK_EMOJI.map((e) => (
                  <button
                    key={e}
                    onClick={() => {
                      onReact(message._id, e);
                      setShowPicker(false);
                    }}
                  >
                    {e}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
