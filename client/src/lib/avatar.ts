/**
 * Deterministic avatar generation: stable gradient + initials per username.
 * No external dependency, no network call.
 */

const PALETTE: [string, string][] = [
  ["#6366f1", "#8b5cf6"],
  ["#ec4899", "#f43f5e"],
  ["#f59e0b", "#ef4444"],
  ["#10b981", "#06b6d4"],
  ["#3b82f6", "#6366f1"],
  ["#84cc16", "#10b981"],
  ["#f97316", "#ec4899"],
  ["#06b6d4", "#3b82f6"],
  ["#a855f7", "#ec4899"],
  ["#14b8a6", "#22c55e"],
];

function hash(str: string): number {
  let h = 0;
  for (let i = 0; i < str.length; i++) {
    h = (h << 5) - h + str.charCodeAt(i);
    h |= 0;
  }
  return Math.abs(h);
}

export function avatarGradient(name: string): string {
  const [a, b] = PALETTE[hash(name) % PALETTE.length];
  return `linear-gradient(135deg, ${a} 0%, ${b} 100%)`;
}

export function initials(name: string): string {
  const cleaned = name.trim().replace(/[^a-zA-Z0-9 ]/g, "");
  const parts = cleaned.split(/\s+/);
  if (parts.length >= 2) return (parts[0][0] + parts[1][0]).toUpperCase();
  return cleaned.slice(0, 2).toUpperCase();
}
