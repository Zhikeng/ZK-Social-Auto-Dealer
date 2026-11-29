import { useEffect, useState } from "react";

/**
 * Slow cross-fading car photos behind the whole app.
 * Photos are hot-linked from images.unsplash.com (free to use, no attribution required).
 * To change the pictures, edit PHOTO_IDS below: open a photo on unsplash.com, and copy the
 * part of its image address that starts with "photo-".
 * Each image is preloaded first, and any that fail to load are skipped, so a bad link can never break the page.
 */
const PHOTO_IDS = [
  "photo-1628519592419-bf288f08cef5", // matte black sports car, wet city street (Jack Lucas Smith)
  "photo-1625231334168-35067f8853ed", // grey sports car, golden hour (Tyler Clemmensen)
  "photo-1508974239320-0a029497e820", // red sports car (Yuvraj Singh)
  "photo-1532581140115-3e355d1ed1de", // orange sports car on roadway (Kevin Bhagat)
  "photo-1553440569-bcc63803a83d",    // red Mercedes-Benz coupe on road (Håkon Sataøen)
];
const urlFor = (id: string) => `https://images.unsplash.com/${id}?auto=format&fit=crop&w=1600&q=70`;
const SECONDS_PER_PHOTO = 12;

export default function BackgroundPhotos() {
  const [ready, setReady] = useState<string[]>([]);
  const [active, setActive] = useState(0);

  // preload; keep only the images that actually load
  useEffect(() => {
    let alive = true;
    PHOTO_IDS.forEach((id) => {
      const url = urlFor(id);
      const img = new Image();
      img.onload = () => alive && setReady((r) => (r.includes(url) ? r : [...r, url]));
      img.src = url;
    });
    return () => { alive = false; };
  }, []);

  // rotate (skipped for people who ask their system to reduce motion)
  useEffect(() => {
    const reduce = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
    if (ready.length < 2 || reduce) return;
    const t = setInterval(() => setActive((i) => (i + 1) % ready.length), SECONDS_PER_PHOTO * 1000);
    return () => clearInterval(t);
  }, [ready.length]);

  return (
    <div className="bg-photos" aria-hidden="true">
      {ready.map((url, i) => (
        <div key={url} className="bg-photo" data-active={i === active} style={{ backgroundImage: `url(${url})` }} />
      ))}
      <div className="bg-veil" />
    </div>
  );
}
