import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";
import { useLive } from "../lib/live";
import WeatherBadge from "./WeatherBadge";
import { Avatar } from "./bits";
import Logo from "./Logo";                         // NEW
import BackgroundPhotos from "./BackgroundPhotos"; // NEW
import MusicPlayer from "./MusicPlayer";           // NEW

export default function Layout() {
  const { me, logout } = useAuth();
  const { sales, connected } = useLive();
  const nav = useNavigate();

  return (
    <>
      <BackgroundPhotos />{/* NEW */}
      <header className="topbar">
        <div className="topbar-inner">
          {/* CHANGED: logo badge + wordmark */}
          <NavLink to="/" className="brand">
            <Logo />
            <span className="brand-word">ZK<span>Auto</span></span>
          </NavLink>
          <nav aria-label="Main">
            <NavLink to="/" end>Feed</NavLink>
            <NavLink to="/cars">Cars</NavLink>
            <NavLink to="/parts">Parts</NavLink>
            <NavLink to="/people">People</NavLink>
          </nav>
          <WeatherBadge />
          {me ? (
            <div className="who">
              <NavLink to={`/u/${me.id}`} className="who-link"><Avatar user={me} size={30} /><span>{me.firstName}</span></NavLink>
              <button className="link" onClick={() => { logout(); nav("/login"); }}>Sign out</button>
            </div>
          ) : <NavLink to="/login" className="btn primary small">Sign in</NavLink>}
        </div>
        <div className="lane" aria-hidden />
      </header>

      {me && sales.length > 0 && (
        <div className="ticker" role="status" aria-live="polite">
          <span className="dot" data-on={connected} /> Just sold:&nbsp;
          {sales.slice(0, 3).map((s, i) => <span key={i}>{s.buyerFirstName} took home a {s.carLabel}{i < Math.min(sales.length, 3) - 1 ? " · " : ""}</span>)}
        </div>
      )}
      <main className="page"><Outlet /></main>
      <footer className="foot muted small">ZK Auto Dealer demo app · weather by Open-Meteo · photos from Unsplash</footer>
      <MusicPlayer />{/* NEW */}
    </>
  );
}
