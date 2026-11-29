import { Link } from "react-router-dom";
import type { User } from "../lib/types";

export function Avatar({ user, size = 40 }: { user: Pick<User, "firstName" | "lastName" | "avatarColor">; size?: number }) {
  const initials = `${user.firstName?.[0] ?? ""}${user.lastName?.[0] ?? ""}`.toUpperCase();
  return <span className="avatar" style={{ background: user.avatarColor, width: size, height: size, fontSize: size * 0.4 }} aria-hidden>{initials}</span>;
}

export function Stars({ value, onChange, count }: { value: number; onChange?: (n: number) => void; count?: number }) {
  return (
    <span className="stars" aria-label={`${value} out of 5 stars`}>
      {[1, 2, 3, 4, 5].map((n) => (
        <button key={n} type="button" disabled={!onChange} className={n <= Math.round(value) ? "on" : ""} onClick={() => onChange?.(n)} aria-label={`${n} star${n > 1 ? "s" : ""}`}>★</button>
      ))}
      {count !== undefined && <span className="muted small"> {count ? `${value.toFixed(1)} (${count})` : "No reviews yet"}</span>}
    </span>
  );
}

/** VIN rendered like a plate: the one distinctive visual in the app */
export const Plate = ({ vin }: { vin: string }) => <span className="plate" title="Vehicle identification number">{vin}</span>;

export const UserLink = ({ user }: { user: User }) => (
  <Link to={`/u/${user.id}`} className="userlink">{user.firstName} {user.lastName}</Link>
);

export const Empty = ({ title, children }: { title: string; children?: React.ReactNode }) => (
  <div className="empty"><h3>{title}</h3>{children && <p>{children}</p>}</div>
);
