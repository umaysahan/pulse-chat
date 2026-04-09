import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { api, ApiError, setTokenProvider } from "../services/api";
import { storage } from "../services/storage";
import type { UserDTO } from "../types/dto";

interface AuthState {
  user: UserDTO | null;
  token: string | null;
  loading: boolean;
}

interface AuthContextValue extends AuthState {
  login: (username: string, password: string) => Promise<void>;
  register: (username: string, password: string, displayName?: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const TOKEN_KEY = "auth.token";
const USER_KEY = "auth.user";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AuthState>(() => ({
    token: storage.get<string>(TOKEN_KEY),
    user: storage.get<UserDTO>(USER_KEY),
    loading: true,
  }));

  // Bind the token provider once so the api module always has fresh token.
  useEffect(() => {
    setTokenProvider(() => storage.get<string>(TOKEN_KEY));
  }, []);

  // On mount: if we have a token, validate it via /me to confirm it's still valid.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const token = storage.get<string>(TOKEN_KEY);
      if (!token) {
        setState({ token: null, user: null, loading: false });
        return;
      }
      try {
        const user = await api.me();
        if (cancelled) return;
        storage.set(USER_KEY, user);
        setState({ token, user, loading: false });
      } catch (err) {
        if (cancelled) return;
        if (err instanceof ApiError && err.status === 401) {
          storage.remove(TOKEN_KEY);
          storage.remove(USER_KEY);
          setState({ token: null, user: null, loading: false });
        } else {
          // Network failure — keep cached user but mark not loading.
          setState((s) => ({ ...s, loading: false }));
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  const persist = useCallback((token: string, user: UserDTO) => {
    storage.set(TOKEN_KEY, token);
    storage.set(USER_KEY, user);
    setState({ token, user, loading: false });
  }, []);

  const login = useCallback(
    async (username: string, password: string) => {
      const { token, user } = await api.login(username, password);
      persist(token, user);
    },
    [persist]
  );

  const register = useCallback(
    async (username: string, password: string, displayName?: string) => {
      const { token, user } = await api.register(username, password, displayName);
      persist(token, user);
    },
    [persist]
  );

  const logout = useCallback(() => {
    storage.remove(TOKEN_KEY);
    storage.remove(USER_KEY);
    setState({ token: null, user: null, loading: false });
    // Force a fresh socket on next login.
    import("../services/socket").then((m) => m.disconnectSocket());
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({ ...state, login, register, logout }),
    [state, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>");
  return ctx;
}
