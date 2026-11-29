import { useEffect, useRef, useState } from "react";

/**
 * Optional looping background music with a small Play / Pause button (bottom-left).
 * Browsers block audio that starts by itself, so music starts only after the visitor clicks Play.
 * Put your track at  client/public/audio/background.mp3  (or set VITE_MUSIC_URL to another address).
 * If the file is missing, the button turns off by itself and nothing else is affected.
 */
const SRC = (import.meta.env as Record<string, string | undefined>).VITE_MUSIC_URL || "/audio/background.mp3";
const VOL_KEY = "zk_music_volume";

function loadVolume(): number {
  try {
    const raw = localStorage.getItem(VOL_KEY);
    const v = raw === null ? NaN : Number(raw);
    return v >= 0 && v <= 1 ? v : 0.25;
  } catch {
    return 0.25;
  }
}

export default function MusicPlayer() {
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [missing, setMissing] = useState(false);
  const [volume, setVolume] = useState(loadVolume);

  useEffect(() => {
    if (audio.current) audio.current.volume = volume;
    try { localStorage.setItem(VOL_KEY, String(volume)); } catch { /* private mode: ignore */ }
  }, [volume]);

  async function toggle() {
    const a = audio.current;
    if (!a) return;
    if (a.paused) {
      try { await a.play(); } catch { /* blocked or file missing: onError / onPause handle the state */ }
    } else {
      a.pause();
    }
  }

  return (
    <div className="music" role="group" aria-label="Background music">
      <audio
        ref={audio}
        src={SRC}
        loop
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onError={() => { setMissing(true); setPlaying(false); }}
      />
      <button
        type="button"
        className="music-btn"
        onClick={toggle}
        disabled={missing}
        aria-pressed={playing}
        title={missing ? "No music file found. Add client/public/audio/background.mp3" : playing ? "Pause music" : "Play music"}
      >
        <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" focusable="false">
          {playing
            ? <path fill="currentColor" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z" />
            : <path fill="currentColor" d="M8 5v14l11-7z" />}
        </svg>
        <span>{missing ? "No audio file" : playing ? "Music on" : "Play music"}</span>
      </button>
      {playing && (
        <input
          type="range" min={0} max={1} step={0.05} value={volume}
          onChange={(e) => setVolume(Number(e.target.value))}
          aria-label="Music volume"
        />
      )}
    </div>
  );
}
