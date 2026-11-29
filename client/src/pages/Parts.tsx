import { useEffect, useMemo, useState } from "react";
import { api, money, pretty } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Part } from "../lib/types";
import Reviews from "../components/Reviews";
import { Empty, Stars } from "../components/bits";
import { Link } from "react-router-dom";

export default function Parts() {
  const { me, toggleFavorite } = useAuth();
  const [parts, setParts] = useState<Part[]>([]);
  const [q, setQ] = useState("");
  const [sort, setSort] = useState("name");
  const [cart, setCart] = useState<Record<string, number>>({});
  const [reviewing, setReviewing] = useState<string | null>(null);
  const [share, setShare] = useState(false);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  const load = () => api<{ parts: Part[] }>(`/api/parts?sort=${sort}${q ? `&q=${encodeURIComponent(q)}` : ""}`).then((r) => setParts(r.parts));
  useEffect(() => { const t = setTimeout(load, 200); return () => clearTimeout(t); }, [q, sort]);

  const lines = useMemo(() => Object.entries(cart).map(([id, qty]) => ({ part: parts.find((p) => p.id === id)!, qty })).filter((l) => l.part), [cart, parts]);
  const total = lines.reduce((s, l) => s + l.part.unitPrice * l.qty, 0);
  const add = (p: Part) => setCart((c) => ({ ...c, [p.id]: Math.min((c[p.id] ?? 0) + 1, p.stockQuantity) }));
  const setQty = (id: string, n: number) => setCart((c) => { const x = { ...c }; n <= 0 ? delete x[id] : (x[id] = n); return x; });

  async function checkout() {
    setErr(""); setMsg("");
    try {
      await api("/api/parts/order", { body: { items: lines.map((l) => ({ partId: l.part.id, quantity: l.qty })), shareToFeed: share } });
      setCart({}); setMsg("Order placed. Your parts are on the way."); load();
    } catch (e: any) { setErr(e.message); load(); }
  }

  return (
    <div className="two-col">
      <section>
        <h1>Parts counter</h1>
        <div className="card filters">
          <label>Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Tires, brake pads, Bosch…" /></label>
          <label>Sort<select value={sort} onChange={(e) => setSort(e.target.value)}><option value="name">Name</option><option value="price_asc">Price, low to high</option><option value="price_desc">Price, high to low</option><option value="rating_desc">Best rated</option></select></label>
        </div>
        {parts.length === 0 ? <Empty title="No parts found">Try a different search.</Empty> : parts.map((p) => (
          <div key={p.id} className="card part">
            <div>
              <h3>{pretty(p.name)} <span className="muted">· {pretty(p.manufacturer)}</span></h3>
              <p className="muted small">{pretty(p.description)}</p>
              <Stars value={p.ratingAvg} count={p.ratingCount} />
              <p className="small">{p.stockQuantity > 0 ? `${p.stockQuantity} in stock` : <span className="error">Out of stock</span>}</p>
            </div>
            <div className="part-actions">
              <strong className="price">{money(p.unitPrice)}</strong>
              <button className="btn small primary" disabled={!me || p.stockQuantity === 0} onClick={() => add(p)}>Add to cart</button>
              {me && <button className="link" onClick={() => toggleFavorite("part", p.id)}>{me.favoriteParts.includes(p.id) ? "Saved" : "Save"}</button>}
              <button className="link" onClick={() => setReviewing(reviewing === p.id ? null : p.id)}>{reviewing === p.id ? "Hide reviews" : "Reviews"}</button>
            </div>
            {reviewing === p.id && <div className="part-reviews"><Reviews targetType="part" targetId={p.id} onChange={load} /></div>}
          </div>
        ))}
      </section>
      <aside className="side">
        <div className="card cart">
          <h3>Your cart</h3>
          {!me ? <p><Link to="/login">Sign in</Link> to buy parts.</p> : lines.length === 0 ? <p className="muted">Nothing here yet. Add a part to get started.</p> : (
            <>
              {lines.map(({ part, qty }) => (
                <div key={part.id} className="cart-line">
                  <span>{pretty(part.name)}<br /><span className="muted small">{pretty(part.manufacturer)}</span></span>
                  <input type="number" min={0} max={part.stockQuantity} value={qty} onChange={(e) => setQty(part.id, Number(e.target.value))} aria-label={`Quantity of ${part.name}`} />
                  <span>{money(part.unitPrice * qty)}</span>
                </div>
              ))}
              <p className="cart-total">Total <strong>{money(total)}</strong></p>
              <label className="check"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Share this order with followers</label>
              <button className="btn primary" onClick={checkout}>Place order</button>
            </>
          )}
          {msg && <p role="status">{msg}</p>}
          {err && <p className="error" role="alert">{err}</p>}
        </div>
      </aside>
    </div>
  );
}
