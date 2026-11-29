import { FormEvent, useCallback, useEffect, useState } from "react";
import { api, timeAgo } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Review } from "../lib/types";
import { Avatar, Empty, Stars, UserLink } from "./bits";

export default function Reviews({ targetType, targetId, onChange }: { targetType: "car" | "part"; targetId: string; onChange?: () => void }) {
  const { me } = useAuth();
  const [list, setList] = useState<Review[]>([]);
  const [rating, setRating] = useState(5);
  const [text, setText] = useState("");
  const [err, setErr] = useState("");

  const load = useCallback(() => api<{ reviews: Review[] }>(`/api/reviews?targetType=${targetType}&targetId=${targetId}`).then((r) => setList(r.reviews)), [targetType, targetId]);
  useEffect(() => { load(); }, [load]);

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr("");
    try { await api("/api/reviews", { body: { targetType, targetId, rating, text } }); setText(""); await load(); onChange?.(); }
    catch (x: any) { setErr(x.message); }
  }

  return (
    <section className="reviews">
      <h3>Reviews</h3>
      {me && (
        <form onSubmit={submit} className="card form">
          <label>Your rating <Stars value={rating} onChange={setRating} /></label>
          <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder={`How was this ${targetType}?`} maxLength={1000} rows={3} />
          {err && <p className="error">{err}</p>}
          <button className="btn primary">Post review</button>
          <p className="muted small">Posting again replaces your earlier review.</p>
        </form>
      )}
      {list.length === 0 ? <Empty title="No reviews yet">Be the first to say how it drives, fits, or wears.</Empty> : list.map((r) => (
        <article key={r.id} className="review">
          <Avatar user={r.author} size={32} />
          <div>
            <div><UserLink user={r.author} /> <Stars value={r.rating} /> <span className="muted small">{timeAgo(r.createdAt)}</span></div>
            {r.text && <p>{r.text}</p>}
          </div>
        </article>
      ))}
    </section>
  );
}
