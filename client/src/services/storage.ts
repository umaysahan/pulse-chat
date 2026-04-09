/** Tiny typed wrapper around localStorage with JSON serialization. */
const ns = "rwc:";

export const storage = {
  get<T>(key: string): T | null {
    try {
      const raw = localStorage.getItem(ns + key);
      return raw ? (JSON.parse(raw) as T) : null;
    } catch {
      return null;
    }
  },
  set<T>(key: string, value: T): void {
    try {
      localStorage.setItem(ns + key, JSON.stringify(value));
    } catch {
      /* ignore quota errors */
    }
  },
  remove(key: string): void {
    localStorage.removeItem(ns + key);
  },
};
