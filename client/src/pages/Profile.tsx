import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useParams } from "react-router-dom";
import { api, money, pretty } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Profile as P } from "../lib/types";
import CarCard from "../components/CarCard";
import PostCard from "../components/PostCard";
import { Avatar, Empty, Plate } from "../components/bits";

export default function Profile() {
  const { id } = useParams();
  const { me, toggleFollow, toggleFavorite } = useAuth();
  const [p, setP] = useState<P | null>(null);
  const [tab, setTab] = useState<"posts" | "purchases" | "favorites">("posts");
  const [err, setErr] = useState("");

  const load = useCallback(() => api<P>(`/api/users/${id}`).then(setP).catch((e) => setErr(e.message)), [id]);
  useEffect(() => { if (me) load(); }, [me, load, me?.favoriteCars.length, me?.favoriteParts.length]);
  if (!me) return <Navigate to="/login" replace />;
  if (!p) return err ? <p className="error">{err}</p> : <p className="muted">Loading…</p>;

  const mine = me.id === p.user.id;
  const following = me.following.includes(p.user.id);

  return (
    <>
      <section className="profile-head card">
        <Avatar user={p.user} size={72} />
        <div>
          <h1>{p.user.firstName} {p.user.lastName}</h1>
          <p className="muted">@{p.user.username}{p.city ? ` · ${pretty(p.city)}${p.state ? `, ${p.state}` : ""}` : ""}</p>
          <p>{p.user.bio}</p>
          <p className="small"><strong>{p.followerCount}</strong> followers · <strong>{p.followingCount}</strong> following · <strong>{p.purchases.length}</strong> cars bought</p>
        </div>
        {!mine && <button className={`btn ${following ? "" : "primary"}`} onClick={async () => { await toggleFollow(p.user.id, !following); load(); }}>{following ? "Following" : "Follow"}</button>}
      </section>

      <div className="tabs" role="tablist">
        {(["posts", "purchases", "favorites"] as const).map((t) => <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{t === "posts" ? "Experiences" : t === "purchases" ? "Past purchases" : "Favorites"}</button>)}
      </div>

      {tab === "posts" && (p.posts.length ? p.posts.map((x) => <PostCard key={x.id} post={x} onDelete={mine ? async (pid) => { await api(`/api/posts/${pid}`, { method: "DELETE" }); load(); } : undefined} />) : <Empty title="No posts yet">{mine ? "Share your first drive from the feed." : "They haven't posted anything yet."}</Empty>)}

      {tab === "purchases" && (
        <>
          {p.purchases.length === 0 && p.partOrders.length === 0 && <Empty title="No purchases yet">{mine ? <>Browse the <Link to="/cars">lot</Link> or the <Link to="/parts">parts counter</Link>.</> : "Nothing to show yet."}</Empty>}
          {p.purchases.map((s) => (
            <div className="card" key={s.id}>
              <Link to={`/cars/${s.carId}`}><strong>{s.year} {pretty(s.make)} {s.model}</strong></Link> <Plate vin={s.vin} />
              <p className="muted small">{new Date(s.saleDate).toLocaleDateString()} · {money(s.salePrice)}</p>
            </div>
          ))}
          {p.partOrders.map((o) => (
            <div className="card" key={o.id}>
              <strong>Parts order</strong> <span className="muted small">{new Date(o.createdAt).toLocaleDateString()} · {money(o.total)}</span>
              <ul className="small">{o.items.map((i, k) => <li key={k}>{i.quantity}× {pretty(i.partName)} ({pretty(i.manufacturer)})</li>)}</ul>
            </div>
          ))}
        </>
      )}

      {tab === "favorites" && (
        <>
          <h3>Favorite cars</h3>
          {p.favoriteCars.length ? <div className="grid">{p.favoriteCars.map((c) => <CarCard key={c.id} car={c} />)}</div> : <Empty title="No favorite cars">Tap Save on any car to pin it here.</Empty>}
          <h3>Saved parts</h3>
          {p.favoriteParts.length ? p.favoriteParts.map((x) => (
            <div className="card part" key={x.id}><span>{pretty(x.name)} · {pretty(x.manufacturer)} · {money(x.unitPrice)}</span>
              {mine && <button className="link" onClick={async () => { await toggleFavorite("part", x.id); load(); }}>Remove</button>}</div>
          )) : <Empty title="No saved parts">Save parts from the parts counter.</Empty>}
        </>
      )}
    </>
  );
}
