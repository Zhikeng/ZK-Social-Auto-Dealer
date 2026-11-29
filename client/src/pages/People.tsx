import { useEffect, useState } from "react";
import { Link, Navigate } from "react-router-dom";
import { api } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { User } from "../lib/types";
import { Avatar } from "../components/bits";

export default function People() {
  const { me, toggleFollow } = useAuth();
  const [q, setQ] = useState("");
  const [users, setUsers] = useState<(User & { isFollowing: boolean })[]>([]);
  useEffect(() => { if (!me) return; const t = setTimeout(() => api<{ users: any[] }>(`/api/users?q=${encodeURIComponent(q)}`).then((r) => setUsers(r.users)), 200); return () => clearTimeout(t); }, [q, me]);
  if (!me) return <Navigate to="/login" replace />;

  return (
    <>
      <h1>People</h1>
      <div className="card filters"><label>Search<input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Name or username" /></label></div>
      <div className="grid">
        {users.map((u) => {
          const following = me.following.includes(u.id);
          return (
            <div key={u.id} className="card person">
              <Avatar user={u} size={48} />
              <div><Link to={`/u/${u.id}`}><strong>{u.firstName} {u.lastName}</strong></Link><br /><span className="muted small">@{u.username}</span></div>
              <button className={`btn small ${following ? "" : "primary"}`} onClick={() => toggleFollow(u.id, !following)}>{following ? "Following" : "Follow"}</button>
            </div>
          );
        })}
      </div>
    </>
  );
}
