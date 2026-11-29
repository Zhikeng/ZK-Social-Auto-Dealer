import { useEffect, useState } from "react";
import { api, pretty } from "../lib/api";
import type { Car } from "../lib/types";
import CarCard from "../components/CarCard";
import { Empty } from "../components/bits";

export default function Cars() {
  const [cars, setCars] = useState<Car[]>([]);
  const [makes, setMakes] = useState<string[]>([]);
  const [f, setF] = useState({ q: "", make: "", condition: "", engine: "", maxPrice: "", status: "AVAILABLE", sort: "price_desc" });
  const [busy, setBusy] = useState(true);
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setF({ ...f, [k]: e.target.value });

  useEffect(() => {
    const t = setTimeout(async () => {
      setBusy(true);
      const qs = new URLSearchParams(Object.entries(f).filter(([, v]) => v) as [string, string][]);
      try { const r = await api<{ cars: Car[]; makes: string[] }>(`/api/cars?${qs}`); setCars(r.cars); setMakes(r.makes); } finally { setBusy(false); }
    }, 200);
    return () => clearTimeout(t);
  }, [f]);

  return (
    <>
      <h1>The lot</h1>
      <div className="card filters">
        <label>Search<input value={f.q} onChange={set("q")} placeholder="Make, model, or color" /></label>
        <label>Make<select value={f.make} onChange={set("make")}><option value="">All</option>{makes.map((m) => <option key={m} value={m}>{pretty(m)}</option>)}</select></label>
        <label>Condition<select value={f.condition} onChange={set("condition")}><option value="">Any</option><option value="NEW">New</option><option value="USED">Used</option></select></label>
        <label>Engine<select value={f.engine} onChange={set("engine")}><option value="">Any</option><option value="GASOLINE">Gasoline</option><option value="ELECTRIC">Electric</option></select></label>
        <label>Max price<input type="number" min={0} step={1000} value={f.maxPrice} onChange={set("maxPrice")} placeholder="50000" /></label>
        <label>Status<select value={f.status} onChange={set("status")}><option value="AVAILABLE">Available</option><option value="">All</option><option value="RESERVED">Reserved</option><option value="SOLD">Sold</option><option value="IN SERVICE">In service</option></select></label>
        <label>Sort<select value={f.sort} onChange={set("sort")}><option value="price_desc">Price, high to low</option><option value="price_asc">Price, low to high</option><option value="year_desc">Newest year</option><option value="rating_desc">Best rated</option></select></label>
      </div>
      <p className="muted small" aria-live="polite">{busy ? "Searching…" : `${cars.length} car${cars.length === 1 ? "" : "s"}`}</p>
      {!busy && cars.length === 0 ? <Empty title="No cars match">Try raising the max price or clearing a filter.</Empty> :
        <div className="grid">{cars.map((c) => <CarCard key={c.id} car={c} />)}</div>}
    </>
  );
}
