/**
 * In-memory presence tracker.
 *
 * Tracks two things:
 *  - Per-room: which userIds are currently in that room (have an open socket joined to it)
 *  - Globally: which userIds have at least one socket connected
 *
 * For multi-instance deployments, swap this for a Redis-backed implementation
 * (SADD on presence:room:{id}, presence:global). The interface stays the same.
 */
export class PresenceService {
  /** roomId → set of {userId} */
  private rooms = new Map<string, Map<string, { username: string; sockets: Set<string> }>>();
  /** userId → number of connected sockets */
  private global = new Map<string, { username: string; sockets: Set<string> }>();

  connect(socketId: string, userId: string, username: string): boolean {
    let entry = this.global.get(userId);
    if (!entry) {
      entry = { username, sockets: new Set() };
      this.global.set(userId, entry);
      entry.sockets.add(socketId);
      return true; // first connection for this user
    }
    entry.sockets.add(socketId);
    return false;
  }

  disconnect(socketId: string, userId: string): boolean {
    const entry = this.global.get(userId);
    if (!entry) return false;
    entry.sockets.delete(socketId);
    if (entry.sockets.size === 0) {
      this.global.delete(userId);
      // Also strip from every room.
      for (const [roomId, members] of this.rooms) {
        const m = members.get(userId);
        if (m) {
          members.delete(userId);
          if (members.size === 0) this.rooms.delete(roomId);
        }
      }
      return true; // user fully offline now
    }
    return false;
  }

  joinRoom(socketId: string, roomId: string, userId: string, username: string): { userId: string; username: string }[] {
    let members = this.rooms.get(roomId);
    if (!members) {
      members = new Map();
      this.rooms.set(roomId, members);
    }
    let entry = members.get(userId);
    if (!entry) {
      entry = { username, sockets: new Set() };
      members.set(userId, entry);
    }
    entry.sockets.add(socketId);
    return [...members.entries()].map(([uid, e]) => ({ userId: uid, username: e.username }));
  }

  leaveRoom(socketId: string, roomId: string, userId: string): { userId: string; username: string }[] {
    const members = this.rooms.get(roomId);
    if (!members) return [];
    const entry = members.get(userId);
    if (!entry) return [...members.entries()].map(([uid, e]) => ({ userId: uid, username: e.username }));
    entry.sockets.delete(socketId);
    if (entry.sockets.size === 0) members.delete(userId);
    if (members.size === 0) {
      this.rooms.delete(roomId);
      return [];
    }
    return [...members.entries()].map(([uid, e]) => ({ userId: uid, username: e.username }));
  }

  getRoomMembers(roomId: string): { userId: string; username: string }[] {
    const members = this.rooms.get(roomId);
    if (!members) return [];
    return [...members.entries()].map(([uid, e]) => ({ userId: uid, username: e.username }));
  }

  getOnlineUserIds(): string[] {
    return [...this.global.keys()];
  }
}

export const presence = new PresenceService();
