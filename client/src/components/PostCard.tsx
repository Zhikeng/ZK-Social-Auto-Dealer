import { FormEvent, useState } from "react";
import { Link } from "react-router-dom";
import { api, timeAgo } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Comment, Post } from "../lib/types";
import { Avatar, Plate, UserLink } from "./bits";

const KIND: Record<Post["kind"], string> = {
  purchase: "Bought a car", parts: "Bought parts", checkin: "Checked in", recommendation: "Recommends", experience: "Shared an experience",
};

export default function PostCard({ post: initial, onDelete }: { post: Post; onDelete?: (id: string) => void }) {
  const { me } = useAuth();
  const [post, setPost] = useState(initial);
  const [open, setOpen] = useState(false);
  const [comments, setComments] = useState<Comment[] | null>(null);
  const [text, setText] = useState("");

  async function like() {
    const r = await api<{ liked: boolean; likeCount: number }>(`/api/posts/${post.id}/like`, { method: "POST", body: {} });
    setPost({ ...post, likedByMe: r.liked, likeCount: r.likeCount });
  }
  async function toggle() {
    setOpen(!open);
    if (!comments) setComments((await api<{ comments: Comment[] }>(`/api/posts/${post.id}/comments`)).comments);
  }
  async function send(e: FormEvent) {
    e.preventDefault();
    if (!text.trim()) return;
    const r = await api<{ comment: Comment }>(`/api/posts/${post.id}/comments`, { body: { text } });
    setComments([...(comments ?? []), r.comment]); setText("");
    setPost({ ...post, commentCount: post.commentCount + 1 });
  }

  return (
    <article className={`card post kind-${post.kind}`}>
      <header>
        <Avatar user={post.author} />
        <div>
          <div><UserLink user={post.author} /> <span className="muted">{KIND[post.kind]}</span></div>
          <div className="muted small">{timeAgo(post.createdAt)}</div>
        </div>
        {me?.id === post.author.id && onDelete && <button className="link small" onClick={() => onDelete(post.id)}>Delete</button>}
      </header>

      {post.text && <p className="post-text">{post.text}</p>}
      {post.imageUrl && <img className="post-img" src={post.imageUrl} alt="" loading="lazy" onError={(e) => (e.currentTarget.style.display = "none")} />}
      {post.checkIn && <p className="checkin">At <strong>{post.checkIn.place}</strong></p>}
      {post.carLabel && (
        <div className="post-car">
          <Link to={`/cars/${post.carId}`}>{post.carLabel}</Link>
          {post.carVin && <Plate vin={post.carVin} />}
        </div>
      )}

      <footer>
        <button className={`link ${post.likedByMe ? "liked" : ""}`} onClick={like}>{post.likedByMe ? "Liked" : "Like"} · {post.likeCount}</button>
        <button className="link" onClick={toggle}>Comments · {post.commentCount}</button>
      </footer>

      {open && (
        <div className="comments">
          {comments?.map((c) => (
            <div key={c.id} className="comment"><Avatar user={c.author} size={26} /><div><UserLink user={c.author} /> {c.text}</div></div>
          ))}
          <form onSubmit={send} className="inline-form">
            <input value={text} onChange={(e) => setText(e.target.value)} placeholder="Add a comment" maxLength={500} />
            <button className="btn small">Send</button>
          </form>
        </div>
      )}
    </article>
  );
}
