interface Props {
  users: string[];
}

export function TypingIndicator({ users }: Props) {
  if (users.length === 0) return <div className="typing-indicator placeholder" />;
  let label: string;
  if (users.length === 1) label = `${users[0]} is typing`;
  else if (users.length === 2) label = `${users[0]} and ${users[1]} are typing`;
  else label = `${users.length} people are typing`;
  return (
    <div className="typing-indicator">
      <span className="dots">
        <i />
        <i />
        <i />
      </span>
      <span>{label}…</span>
    </div>
  );
}
