import { useCallback, useState } from "react";
import { api } from "../services/api";
import type { MessageDTO } from "../types/dto";

interface SearchState {
  results: MessageDTO[];
  total: number;
  query: string;
  loading: boolean;
  error: string | null;
}

export function useSearch(roomId: string | null) {
  const [state, setState] = useState<SearchState>({
    results: [],
    total: 0,
    query: "",
    loading: false,
    error: null,
  });

  const search = useCallback(async (q: string, user?: string) => {
    if (!roomId || !q.trim()) {
      setState(s => ({ ...s, results: [], total: 0, query: "" }));
      return;
    }
    setState(s => ({ ...s, loading: true, error: null, query: q }));
    try {
      const res = await api.searchMessages(roomId, q, { user, limit: 30 });
      setState({ results: res.messages, total: res.total, query: q, loading: false, error: null });
    } catch (err) {
      setState(s => ({ ...s, loading: false, error: (err as Error).message }));
    }
  }, [roomId]);

  const clear = useCallback(() => {
    setState({ results: [], total: 0, query: "", loading: false, error: null });
  }, []);

  return { ...state, search, clear };
}
