import { useCallback, useEffect, useState } from "react";
import { describe, driveTip, fetchWeather, getPosition, Weather } from "../lib/weather";

export default function WeatherBadge() {
  const [w, setW] = useState<Weather | null>(null);
  const [error, setError] = useState(false);
  const [open, setOpen] = useState(false);

  const load = useCallback(async () => {
    try {
      setError(false);
      const pos = await getPosition();
      setW(await fetchWeather(pos.lat, pos.lon, pos.fallback));
    } catch { setError(true); }
  }, []);

  useEffect(() => { load(); const t = setInterval(load, 10 * 60 * 1000); return () => clearInterval(t); }, [load]);

  if (error) return <button className="weather" onClick={load}>Weather unavailable. Retry</button>;
  if (!w) return <div className="weather" aria-busy="true">Checking the sky…</div>;
  return (
    <div className="weather-wrap">
      <button className="weather" onClick={() => setOpen((o) => !o)} aria-expanded={open}>
        <strong>{w.tempF}°F</strong> {describe(w.code)} <span className="muted">{w.place}</span>
      </button>
      {open && (
        <div className="weather-pop" role="dialog">
          <p><strong>{w.place}</strong>{w.fallback && <span className="muted"> (location blocked, showing Boston)</span>}</p>
          <p>Feels like {w.feelsF}°F · Wind {w.windMph} mph · {w.isDay ? "Daytime" : "Night"}</p>
          <p className="tip">{driveTip(w)}</p>
          <p className="muted small">Updated {new Date(w.fetchedAt).toLocaleTimeString()} · Open-Meteo</p>
          <button className="btn small" onClick={load}>Refresh</button>
        </div>
      )}
    </div>
  );
}
