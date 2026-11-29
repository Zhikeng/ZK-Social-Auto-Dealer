import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { apiUrl, getToken } from "./api";
import { useAuth } from "./auth";
import type { Post } from "./types";

export interface SaleEvent { carLabel: string; buyerFirstName: string; at: string }
interface LiveCtx { livePosts: Post[]; sales: SaleEvent[]; connected: boolean; clearLive: () => void }
const Ctx = createContext<LiveCtx>({ livePosts: [], sales: [], connected: false, clearLive: () => {} });
export const useLive = () => useContext(Ctx);

/** Subscribes to the server's Server-Sent Events stream while signed in. */
export function LiveProvider({ children }: { children: ReactNode }) {
  const { me } = useAuth();
  const [livePosts, setLivePosts] = useState<Post[]>([]);
  const [sales, setSales] = useState<SaleEvent[]>([]);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const token = getToken();
    if (!me || !token) { setConnected(false); return; }
    const es = new EventSource(`${apiUrl("/api/events")}?token=${encodeURIComponent(token)}`);
    es.onopen = () => setConnected(true);
    es.onerror = () => setConnected(false); // EventSource retries on its own
    es.addEventListener("post", (e) => setLivePosts((p) => [JSON.parse((e as MessageEvent).data), ...p]));
    es.addEventListener("sale", (e) => setSales((s) => [JSON.parse((e as MessageEvent).data), ...s].slice(0, 5)));
    return () => es.close();
  }, [me?.id]);

  return <Ctx.Provider value={{ livePosts, sales, connected, clearLive: () => setLivePosts([]) }}>{children}</Ctx.Provider>;
}
