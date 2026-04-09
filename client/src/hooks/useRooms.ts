import { useCallback, useEffect, useState } from "react";
import { api } from "../services/api";
import type { RoomDTO } from "../types/dto";

interface State {
  rooms: RoomDTO[];
  loading: boolean;
  error: string | null;
}

export function useRooms() {
  const [state, setState] = useState<State>({ rooms: [], loading: true, error: null });

  const refresh = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    try {
      const rooms = await api.listRooms();
      setState({ rooms, loading: false, error: null });
    } catch (err) {
      setState({ rooms: [], loading: false, error: (err as Error).message });
    }
  }, []);

  const createRoom = useCallback(async (name: string): Promise<RoomDTO> => {
    const room = await api.createRoom(name);
    setState((s) => ({ ...s, rooms: [room, ...s.rooms.filter((r) => r._id !== room._id)] }));
    return room;
  }, []);

  const openDm = useCallback(async (username: string): Promise<RoomDTO> => {
    const room = await api.openDm(username);
    setState((s) => ({ ...s, rooms: [room, ...s.rooms.filter((r) => r._id !== room._id)] }));
    return room;
  }, []);

  const updateRoomLocally = useCallback((updater: (rooms: RoomDTO[]) => RoomDTO[]) => {
    setState((s) => ({ ...s, rooms: updater(s.rooms) }));
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  return { ...state, refresh, createRoom, openDm, updateRoomLocally };
}
