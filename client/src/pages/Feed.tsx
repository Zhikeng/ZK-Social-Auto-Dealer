import { FormEvent, useCallback, useEffect, useMemo, useState } from "react";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import { useLive } from "../lib/live";
import type { Car, Post } from "../lib/types";
import PostCard from "../components/PostCard";
import { Empty } from "../components/bits";
import { Navigate, Link } from "react-router-dom";

export default function Feed() {
  const { me, loading } = useAuth();
  const { livePosts } = useLive();
  const [scope, setScope] = useState<"following" | "all">("following");
  const [posts, setPosts] = useState<Post[]>([]);
  const [busy, setBusy] = useState(true);
  const [cars, setCars] = useState<Car[]>([]);

  const load = useCallback(async () => {
    setBusy(true);
    try { setPosts((await api<{ posts: Post[] }>(`/api/posts?scope=${scope}`)).posts); } finally { setBusy(false); }
  }, [scope]);
  useEffect(() => { if (me) load(); }, [me, load]);
  useEffect(() => { if (me) api<{ cars: Car[] }>("/api/cars?sort=year_desc").then((r) => setCars(r.cars)); }, [me]);

  const all = useMemo(() => {
    const seen = new Set(posts.map((p) => p.id));
    return [...livePosts.filter((p) => !seen.has(p.id)), ...posts];
  }, [livePosts, posts]);

  if (loading) return <p className="muted">Loading…</p>;
  if (!me) return <Navigate to="/login" replace />;

  return (
    <div className="two-col">
      <section>
        <Composer cars={cars} onPosted={(p) => setPosts((x) => [p, ...x])} />
        <div className="tabs" role="tablist">
          <button role="tab" aria-selected={scope === "following"} onClick={() => setScope("following")}>Friends</button>
          <button role="tab" aria-selected={scope === "all"} onClick={() => setScope("all")}>Everyone</button>
        </div>
        {busy && all.length === 0 ? <p className="muted">Loading the feed…</p> :
          all.length === 0 ? <Empty title="Your feed is quiet">Follow some people to see their purchases the moment they happen. <Link to="/people">Find people</Link></Empty> :
          all.map((p) => <PostCard key={p.id} post={p} onDelete={async (id) => { await api(`/api/posts/${id}`, { method: "DELETE" }); setPosts((x) => x.filter((y) => y.id !== id)); }} />)}
      </section>
      <aside className="side">
        <div className="card">
          <h3>Live from friends</h3>
          <p className="muted small">When someone you follow buys a car or parts, it lands at the top of your feed without a refresh.</p>
        </div>
      </aside>
    </div>
  );
}

function Composer({ cars, onPosted }: { cars: Car[]; onPosted: (p: Post) => void }) {
  const [kind, setKind] = useState<"experience" | "checkin" | "recommendation">("experience");
  const [text, setText] = useState("");
  const [imageUrl, setImageUrl] = useState("");
  const [place, setPlace] = useState("");
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(null);
  const [carId, setCarId] = useState("");
  const [err, setErr] = useState("");

  function locate() {
    navigator.geolocation?.getCurrentPosition((p) => { setCoords({ lat: p.coords.latitude, lon: p.coords.longitude }); if (!place) setPlace("Current location"); }, () => setErr("Location is blocked in this browser."));
  }
  async function submit(e: FormEvent) {
    e.preventDefault(); setErr("");
    try {
      const r = await api<{ post: Post }>("/api/posts", { body: { kind, text, imageUrl: imageUrl || undefined, carId: carId || undefined, checkIn: kind === "checkin" && place ? { place, ...coords } : undefined } });
      onPosted(r.post); setText(""); setImageUrl(""); setPlace(""); setCoords(null);
    } catch (x: any) { setErr(x.message); }
  }

  return (
    <form className="card form composer" onSubmit={submit}>
      <div className="row">
        <label>Post type
          <select value={kind} onChange={(e) => setKind(e.target.value as any)}>
            <option value="experience">Driving experience</option><option value="checkin">Check-in</option><option value="recommendation">Recommendation</option>
          </select>
        </label>
        <label>About a car (optional)
          <select value={carId} onChange={(e) => setCarId(e.target.value)}>
            <option value="">None</option>
            {cars.map((c) => <option key={c.id} value={c.id}>{c.year} {c.make} {c.model}</option>)}
          </select>
        </label>
      </div>
      <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={1000} placeholder="What's the drive like?" />
      <label>Photo link<input type="url" value={imageUrl} onChange={(e) => setImageUrl(e.target.value)} placeholder="https://…/photo.jpg" /></label>
      {kind === "checkin" && (
        <div className="row">
          <label>Where are you?<input value={place} onChange={(e) => setPlace(e.target.value)} placeholder="Blue Hills Reservation" /></label>
          <button type="button" className="btn small" onClick={locate}>{coords ? "Location added" : "Use my location"}</button>
        </div>
      )}
      {err && <p className="error">{err}</p>}
      <button className="btn primary">Post</button>
    </form>
  );
}
