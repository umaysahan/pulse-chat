import { avatarGradient, initials } from "../../lib/avatar";
import { cx } from "../../lib/cx";

interface Props {
  name: string;
  size?: number;
  online?: boolean;
  className?: string;
  avatarUrl?: string | null;
}

export function Avatar({ name, size = 36, online, className, avatarUrl }: Props) {
  return (
    <div
      className={cx("avatar", online && "is-online", className)}
      style={{
        width: size,
        height: size,
        background: avatarUrl ? "none" : avatarGradient(name),
        fontSize: size * 0.4,
      }}
      title={name}
    >
      {avatarUrl ? (
        <img src={avatarUrl} alt={name} className="avatar-img" />
      ) : (
        initials(name)
      )}
      {online !== undefined && <span className={cx("presence-dot", online && "online")} />}
    </div>
  );
}
