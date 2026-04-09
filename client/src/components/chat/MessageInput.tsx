import { useEffect, useRef, useState } from "react";

interface Props {
  onSend: (body: string) => void;
  onTyping: () => void;
  replyTo: { id: string; username: string; body: string } | null;
  onCancelReply: () => void;
}

const EMOJIS = [
  // Smileys
  "😀","😃","😄","😁","😆","😂","🤣","😊",
  "🙂","😉","😍","🥰","😘","😋","😎","🤩",
  "🥳","🤓","😏","🤔","🤨","🧐","😴","🥱",
  // Sad / upset
  "😢","😭","😞","😔","😟","🙁","😣","😩",
  "🥺","😤","😠","😡","🤬","🤯","😳","😱",
  // Hands & people
  "👍","👎","👌","✌️","🤞","🤟","🤘","🤙",
  "👏","🙌","🤝","🙏","💪","👀","🫶","🫡",
  // Hearts
  "❤️","🧡","💛","💚","💙","💜","🖤","🤍",
  "💕","💔","❣️","💖","💗","💓","💝","💘",
  // Symbols & objects
  "💯","💥","💢","🔥","✨","⭐","🌟","⚡",
  "🎉","🎊","🎁","🚀","🌈","☀️","🌙","☕",
];

export function MessageInput({ onSend, onTyping, replyTo, onCancelReply }: Props) {
  const [value, setValue] = useState("");
  const [showPicker, setShowPicker] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (replyTo) inputRef.current?.focus();
  }, [replyTo]);

  // Close emoji picker on outside click.
  useEffect(() => {
    if (!showPicker) return;
    const onClick = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setShowPicker(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, [showPicker]);

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!value.trim()) return;
    onSend(value);
    setValue("");
    setShowPicker(false);
  };

  const insertEmoji = (emoji: string) => {
    const input = inputRef.current;
    if (!input) {
      setValue((v) => v + emoji);
      return;
    }
    const start = input.selectionStart ?? value.length;
    const end = input.selectionEnd ?? value.length;
    const next = value.slice(0, start) + emoji + value.slice(end);
    setValue(next);
    onTyping();
    // preventScroll stops the browser from auto-scrolling the input into view,
    // which used to push the whole layout (and the picker) down.
    requestAnimationFrame(() => {
      input.focus({ preventScroll: true });
      const pos = start + emoji.length;
      input.setSelectionRange(pos, pos);
    });
  };

  return (
    <div className="message-input-wrap" ref={wrapRef}>
      {replyTo && (
        <div className="reply-preview">
          <div>
            <span className="reply-label">Replying to</span>{" "}
            <span className="reply-author">@{replyTo.username}</span>
            <div className="reply-body">{replyTo.body}</div>
          </div>
          <button className="link" onClick={onCancelReply}>
            ✕
          </button>
        </div>
      )}

      {showPicker && (
        <div
          className="input-emoji-panel"
          role="dialog"
          aria-label="Emoji picker"
          // Block focus shift so the input keeps caret + page never scrolls.
          onMouseDown={(e) => e.preventDefault()}
        >
          {EMOJIS.map((e, i) => (
            <button
              key={`${e}-${i}`}
              type="button"
              onClick={() => insertEmoji(e)}
              onMouseDown={(ev) => ev.preventDefault()}
              tabIndex={-1}
            >
              {e}
            </button>
          ))}
        </div>
      )}

      <form className="message-input" onSubmit={submit}>
        <input
          ref={inputRef}
          type="text"
          placeholder="Type a message…  (use @username to mention)"
          value={value}
          onChange={(e) => {
            setValue(e.target.value);
            onTyping();
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              if (showPicker) setShowPicker(false);
              else if (replyTo) onCancelReply();
            }
          }}
          autoComplete="off"
        />
        <button
          type="button"
          className="input-emoji-btn"
          onClick={() => setShowPicker((s) => !s)}
          onMouseDown={(e) => e.preventDefault()}
          title="Insert emoji"
          aria-label="Insert emoji"
        >
          😊
        </button>
        <button type="submit" disabled={!value.trim()}>
          Send
        </button>
      </form>
    </div>
  );
}
