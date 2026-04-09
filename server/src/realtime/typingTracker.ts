/**
 * In-memory typing tracker. roomId → set of usernames typing.
 * For multi-instance, replace with Redis SADD/SREM under typing:{roomId}.
 */
export class TypingTracker {
  private rooms = new Map<string, Set<string>>();

  start(roomId: string, username: string): string[] {
    let set = this.rooms.get(roomId);
    if (!set) {
      set = new Set();
      this.rooms.set(roomId, set);
    }
    set.add(username);
    return [...set];
  }

  stop(roomId: string, username: string): string[] {
    const set = this.rooms.get(roomId);
    if (!set) return [];
    set.delete(username);
    if (set.size === 0) {
      this.rooms.delete(roomId);
      return [];
    }
    return [...set];
  }

  removeUserEverywhere(username: string): { roomId: string; users: string[] }[] {
    const updates: { roomId: string; users: string[] }[] = [];
    for (const [roomId, set] of this.rooms) {
      if (set.delete(username)) {
        updates.push({ roomId, users: [...set] });
        if (set.size === 0) this.rooms.delete(roomId);
      }
    }
    return updates;
  }
}

export const typingTracker = new TypingTracker();
