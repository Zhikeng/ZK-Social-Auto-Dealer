import { Link } from "react-router-dom";
import { money, pretty } from "../lib/api";
import { useAuth } from "../lib/auth";
import type { Car } from "../lib/types";
import { Stars } from "./bits";

export default function CarCard({ car }: { car: Car }) {
  const { me, toggleFavorite } = useAuth();
  const saved = me?.favoriteCars.includes(car.id);
  return (
    <article className={`card car status-${car.status.replace(" ", "-").toLowerCase()}`}>
      <div className="car-swatch" style={{ background: swatch(car.color) }} aria-hidden><span>{car.year}</span></div>
      <div className="car-body">
        <h3><Link to={`/cars/${car.id}`}>{pretty(car.make)} {car.model}</Link></h3>
        <p className="muted small">{car.condition === "NEW" ? "New" : `Used · ${car.mileage.toLocaleString()} mi`} · {pretty(car.color)} · {car.engine === "ELECTRIC" ? "Electric" : "Gasoline"}</p>
        <Stars value={car.ratingAvg} count={car.ratingCount} />
        <div className="car-foot">
          <strong className="price">{money(car.price)}</strong>
          <span className="badge">{car.status === "AVAILABLE" ? "Available" : pretty(car.status)}</span>
          {me && <button className={`link ${saved ? "liked" : ""}`} onClick={() => toggleFavorite("car", car.id)}>{saved ? "Saved" : "Save"}</button>}
        </div>
      </div>
    </article>
  );
}

const COLORS: Record<string, string> = { SILVER: "#C3CAD1", WHITE: "#F4F6F7", BLACK: "#222A33", GOLD: "#C9A227", RED: "#C0392B", ORANGE: "#E07B20", BLUE: "#2F5FA8", GREY: "#8A949E", GRAY: "#8A949E", YELLOW: "#E8C21D" };
const swatch = (c?: string) => COLORS[(c ?? "").toUpperCase()] ?? "#8A949E";
