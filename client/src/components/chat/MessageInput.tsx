import { useCallback, useEffect, useRef, useState } from "react";

interface Props {
  onSend: (body: string) => void;
  onSendFile: (file: File, body?: string) => void;
  onTyping: () => void;
  replyTo: { id: string; username: string; body: string } | null;
  onCancelReply: () => void;
}

interface PendingFile {
  file: File;
  previewUrl: string | null;
}

const EMOJIS = [
  // Smileys
  "\u{1F600}","\u{1F603}","\u{1F604}","\u{1F601}","\u{1F606}","\u{1F602}","\u{1F923}","\u{1F60A}",
  "\u{1F642}","\u{1F609}","\u{1F60D}","\u{1F970}","\u{1F618}","\u{1F60B}","\u{1F60E}","\u{1F929}",
  "\u{1F973}","\u{1F913}","\u{1F60F}","\u{1F914}","\u{1F928}","\u{1F9D0}","\u{1F634}","\u{1F971}",
  // Sad / upset
  "\u{1F622}","\u{1F62D}","\u{1F61E}","\u{1F614}","\u{1F61F}","\u{1F641}","\u{1F623}","\u{1F629}",
  "\u{1F97A}","\u{1F624}","\u{1F620}","\u{1F621}","\u{1F92C}","\u{1F92F}","\u{1F633}","\u{1F631}",
  // Hands & people
  "\u{1F44D}","\u{1F44E}","\u{1F44C}","\u270C\uFE0F","\u{1F91E}","\u{1F91F}","\u{1F918}","\u{1F919}",
  "\u{1F44F}","\u{1F64C}","\u{1F91D}","\u{1F64F}","\u{1F4AA}","\u{1F440}","\u{1FAF6}","\u{1FAE1}",
  // Hearts
  "\u2764\uFE0F","\u{1F9E1}","\u{1F49B}","\u{1F49A}","\u{1F499}","\u{1F49C}","\u{1F5A4}","\u{1F90D}",
  "\u{1F495}","\u{1F494}","\u2763\uFE0F","\u{1F496}","\u{1F497}","\u{1F493}","\u{1F49D}","\u{1F498}",
  // Symbols & objects
  "\u{1F4AF}","\u{1F4A5}","\u{1F4A2}","\u{1F525}","\u2728","\u2B50","\u{1F31F}","\u26A1",
  "\u{1F389}","\u{1F38A}","\u{1F381}","\u{1F680}","\u{1F308}","\u2600\uFE0F","\u{1F319}","\u2615",
];

export function MessageInput({ onSend, onSendFile, onTyping, replyTo, onCancelReply }: Props) {
  const [value, setValue] = useState("");
  const [showPicker, setShowPicker] = useState(false);
  const [pendingFile, setPendingFile] = useState<PendingFile | null>(null);
  const [dragging, setDragging] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const wrapRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const dragCounter = useRef(0);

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
    if (pendingFile) {
      onSendFile(pendingFile.file, value.trim() || undefined);
      setPendingFile(null);
      setValue("");
      setShowPicker(false);
      return;
    }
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
    requestAnimationFrame(() => {
      input.focus({ preventScroll: true });
      const pos = start + emoji.length;
      input.setSelectionRange(pos, pos);
    });
  };

  const handleFile = useCallback((file: File) => {
    const previewUrl = file.type.startsWith("image/") ? URL.createObjectURL(file) : null;
    setPendingFile({ file, previewUrl });
  }, []);

  const handleDragEnter = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current++;
    if (e.dataTransfer.types.includes("Files")) {
      setDragging(true);
    }
  }, []);

  const handleDragLeave = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    dragCounter.current--;
    if (dragCounter.current === 0) {
      setDragging(false);
    }
  }, []);

  const handleDragOver = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
  }, []);

  const handleDrop = useCallback((e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setDragging(false);
    dragCounter.current = 0;
    const files = e.dataTransfer.files;
    if (files.length > 0) {
      handleFile(files[0]);
    }
  }, [handleFile]);

  const handleFileSelect = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (files && files.length > 0) {
      handleFile(files[0]);
    }
    // Reset so the same file can be re-selected
    e.target.value = "";
  }, [handleFile]);

  const clearPendingFile = useCallback(() => {
    if (pendingFile?.previewUrl) {
      URL.revokeObjectURL(pendingFile.previewUrl);
    }
    setPendingFile(null);
  }, [pendingFile]);

  return (
    <div
      className="message-input-wrap drop-zone"
      ref={wrapRef}
      onDragEnter={handleDragEnter}
      onDragLeave={handleDragLeave}
      onDragOver={handleDragOver}
      onDrop={handleDrop}
    >
      {dragging && (
        <div className="drop-overlay">Drop file to upload</div>
      )}

      {replyTo && (
        <div className="reply-preview">
          <div>
            <span className="reply-label">Replying to</span>{" "}
            <span className="reply-author">@{replyTo.username}</span>
            <div className="reply-body">{replyTo.body}</div>
          </div>
          <button className="link" onClick={onCancelReply}>
            {"\u2715"}
          </button>
        </div>
      )}

      {pendingFile && (
        <div className="file-preview">
          {pendingFile.previewUrl ? (
            <img src={pendingFile.previewUrl} alt={pendingFile.file.name} />
          ) : (
            <span style={{ fontSize: 24 }}>{"\u{1F4CE}"}</span>
          )}
          <div className="file-info">
            <div className="file-name">{pendingFile.file.name}</div>
            <div className="file-size">{(pendingFile.file.size / 1024).toFixed(0)} KB</div>
          </div>
          <button className="link" onClick={clearPendingFile}>{"\u2715"}</button>
        </div>
      )}

      {showPicker && (
        <div
          className="input-emoji-panel"
          role="dialog"
          aria-label="Emoji picker"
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
          type="file"
          ref={fileInputRef}
          style={{ display: "none" }}
          onChange={handleFileSelect}
        />
        <button
          type="button"
          className="file-btn"
          onClick={() => fileInputRef.current?.click()}
          title="Attach file"
          aria-label="Attach file"
        >
          {"\u{1F4CE}"}
        </button>
        <input
          ref={inputRef}
          type="text"
          placeholder="Type a message — use @username to mention"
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
          {"\u{1F60A}"}
        </button>
        <button type="submit" disabled={!value.trim() && !pendingFile}>
          Send
        </button>
      </form>
    </div>
  );
}
