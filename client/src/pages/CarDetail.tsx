import { useCallback, useEffect, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { api, money, pretty } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Car } from "../lib/types";
import Reviews from "../components/Reviews";
import { Plate, Stars } from "../components/bits";

interface Detail { car: Car; services: { _id: string; serviceDate: string; description: string; totalCost: number; parts: { partName: string; manufacturer: string; quantityUsed: number }[] }[] }

export default function CarDetail() {
  const { id } = useParams();
  const { me, toggleFavorite } = useAuth();
  const nav = useNavigate();
  const [d, setD] = useState<Detail | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [share, setShare] = useState(true);
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);

  const load = useCallback(() => api<Detail>(`/api/cars/${id}`).then(setD).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { load(); }, [load]);

  async function buy() {
    setBusy(true); setErr("");
    try { await api(`/api/cars/${id}/purchase`, { body: { shareToFeed: share } }); nav(`/u/${me!.id}`); }
    catch (e: any) { setErr(e.message); setConfirm(false); load(); } finally { setBusy(false); }
  }

  if (!d) return err ? <p className="error">{err}</p> : <p className="muted">Loading…</p>;
  const c = d.car;
  const saved = me?.favoriteCars.includes(c.id);

  return (
    <>
      <p><Link to="/cars">‹ Back to the lot</Link></p>
      <div className="detail">
        <div>
          <h1>{c.year} {pretty(c.make)} {c.model}</h1>
          <Plate vin={c.vin} />
          <Stars value={c.ratingAvg} count={c.ratingCount} />
          <dl className="specs">
            <dt>Condition</dt><dd>{c.condition === "NEW" ? "New" : "Used"}</dd>
            <dt>Mileage</dt><dd>{c.mileage.toLocaleString()} mi</dd>
            <dt>Color</dt><dd>{pretty(c.color)}</dd>
            <dt>Engine</dt><dd>{c.engine === "ELECTRIC" ? "Electric" : "Gasoline"}</dd>
            <dt>Built in</dt><dd>{c.country}</dd>
            <dt>Status</dt><dd>{pretty(c.status)}</dd>
          </dl>
        </div>
        <aside className="card buybox">
          <p className="price big">{money(c.price)}</p>
          {!me ? <Link className="btn primary" to="/login">Sign in to buy</Link> :
            c.status !== "AVAILABLE" ? <p className="muted">This car is {pretty(c.status).toLowerCase()}, so it can't be purchased right now.</p> :
            !confirm ? <button className="btn primary" onClick={() => setConfirm(true)}>Buy this car</button> : (
              <div className="form">
                <p>Confirm purchase of the {c.year} {pretty(c.make)} {c.model} for <strong>{money(c.price)}</strong>?</p>
                <label className="check"><input type="checkbox" checked={share} onChange={(e) => setShare(e.target.checked)} /> Share it with my followers</label>
                <button className="btn primary" disabled={busy} onClick={buy}>{busy ? "Processing…" : "Confirm purchase"}</button>
                <button className="link" onClick={() => setConfirm(false)}>Cancel</button>
              </div>
            )}
          {me && <button className="link" onClick={() => toggleFavorite("car", c.id)}>{saved ? "Saved to favorites" : "Save to favorites"}</button>}
          {err && <p className="error" role="alert">{err}</p>}
        </aside>
      </div>

      {d.services.length > 0 && (
        <section>
          <h3>Service history</h3>
          {d.services.map((s) => (
            <div className="card" key={s._id}>
              <strong>{pretty(s.description)}</strong> <span className="muted small">{new Date(s.serviceDate).toLocaleDateString()} · {money(s.totalCost)}</span>
              <ul className="small">{s.parts.map((p, i) => <li key={i}>{p.quantityUsed}× {pretty(p.partName)} ({pretty(p.manufacturer)})</li>)}</ul>
            </div>
          ))}
        </section>
      )}
      <Reviews targetType="car" targetId={c.id} onChange={load} />
    </>
  );
}
