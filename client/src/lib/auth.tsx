import { createContext, useCallback, useContext, useEffect, useState, ReactNode } from "react";
import { api, getToken, setToken } from "./api";
import type { Me } from "./types";

interface AuthCtx {
  me: Me | null; loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (b: Record<string, string>) => Promise<void>;
  logout: () => void;
  toggleFavorite: (kind: "car" | "part", id: string) => Promise<void>;
  toggleFollow: (userId: string, follow: boolean) => Promise<void>;
}
const Ctx = createContext<AuthCtx>(null as any);
export const useAuth = () => useContext(Ctx);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [me, setMe] = useState<Me | null>(null);
  const [loading, setLoading] = useState(!!getToken());

  useEffect(() => {
    if (!getToken()) return;
    api<Me>("/api/auth/me").then(setMe).catch(() => setToken(null)).finally(() => setLoading(false));
  }, []);

  const finish = (r: { token: string; user: Me }) => { setToken(r.token); setMe(r.user); };
  const login = useCallback(async (email: string, password: string) => finish(await api("/api/auth/login", { body: { email, password } })), []);
  const register = useCallback(async (b: Record<string, string>) => finish(await api("/api/auth/register", { body: b })), []);
  const logout = useCallback(() => { setToken(null); setMe(null); }, []);

  const toggleFavorite = useCallback(async (kind: "car" | "part", id: string) => {
    const r = await api<{ saved: boolean }>("/api/users/me/favorites", { body: { kind, id } });
    setMe((m) => {
      if (!m) return m;
      const key = kind === "car" ? "favoriteCars" : "favoriteParts";
      return { ...m, [key]: r.saved ? [...m[key], id] : m[key].filter((x) => x !== id) };
    });
  }, []);

  const toggleFollow = useCallback(async (userId: string, follow: boolean) => {
    await api(`/api/users/${userId}/follow`, { method: follow ? "POST" : "DELETE" });
    setMe((m) => m && { ...m, following: follow ? [...m.following, userId] : m.following.filter((x) => x !== userId) });
  }, []);

  return <Ctx.Provider value={{ me, loading, login, register, logout, toggleFavorite, toggleFollow }}>{children}</Ctx.Provider>;
}
