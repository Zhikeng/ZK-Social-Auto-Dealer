// Real-time weather via Open-Meteo (free, no API key). Place names via BigDataCloud's free client reverse-geocoder.
export interface Weather { tempF: number; feelsF: number; windMph: number; code: number; isDay: boolean; place: string; fetchedAt: number; fallback: boolean }

const BOSTON = { lat: 42.3601, lon: -71.0589, place: "Boston, MA" };

export function getPosition(): Promise<{ lat: number; lon: number; fallback: boolean }> {
  return new Promise((resolve) => {
    if (!("geolocation" in navigator)) return resolve({ lat: BOSTON.lat, lon: BOSTON.lon, fallback: true });
    navigator.geolocation.getCurrentPosition(
      (p) => resolve({ lat: p.coords.latitude, lon: p.coords.longitude, fallback: false }),
      () => resolve({ lat: BOSTON.lat, lon: BOSTON.lon, fallback: true }),
      { timeout: 8000, maximumAge: 10 * 60 * 1000 }
    );
  });
}

export async function fetchWeather(lat: number, lon: number, fallback: boolean): Promise<Weather> {
  const url =
    `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}` +
    `&current=temperature_2m,apparent_temperature,weather_code,wind_speed_10m,is_day` +
    `&temperature_unit=fahrenheit&wind_speed_unit=mph`;
  const res = await fetch(url);
  if (!res.ok) throw new Error("Weather service unavailable");
  const c = (await res.json()).current;

  let place = fallback ? BOSTON.place : "Your location";
  if (!fallback) {
    try {
      const g = await (await fetch(`https://api.bigdatacloud.net/data/reverse-geocode-client?latitude=${lat}&longitude=${lon}&localityLanguage=en`)).json();
      const city = g.city || g.locality;
      if (city) place = g.principalSubdivisionCode ? `${city}, ${String(g.principalSubdivisionCode).split("-").pop()}` : city;
    } catch { /* keep generic place name */ }
  }
  return { tempF: Math.round(c.temperature_2m), feelsF: Math.round(c.apparent_temperature), windMph: Math.round(c.wind_speed_10m), code: c.weather_code, isDay: c.is_day === 1, place, fetchedAt: Date.now(), fallback };
}

// WMO weather interpretation codes
export function describe(code: number): string {
  if (code === 0) return "Clear";
  if (code <= 2) return "Partly cloudy";
  if (code === 3) return "Overcast";
  if (code === 45 || code === 48) return "Fog";
  if (code >= 51 && code <= 57) return "Drizzle";
  if (code >= 61 && code <= 67) return "Rain";
  if (code >= 71 && code <= 77) return "Snow";
  if (code >= 80 && code <= 82) return "Rain showers";
  if (code === 85 || code === 86) return "Snow showers";
  if (code >= 95) return "Thunderstorm";
  return "Mixed";
}

export function driveTip(w: Weather): string {
  const d = describe(w.code);
  if (/Snow/.test(d)) return "Snow on the road. Good day for all-season tires and an early start.";
  if (/Rain|Drizzle|Thunder/.test(d)) return "Wet roads. Check your wipers and brake pads before you head out.";
  if (d === "Fog") return "Low visibility. Low beams, longer following distance.";
  if (w.tempF <= 32) return "Freezing out. Tire pressure drops in the cold, so check it.";
  if (w.windMph >= 25) return "Gusty. Keep both hands on the wheel on bridges.";
  return "Clear conditions. A good day for a drive.";
}
