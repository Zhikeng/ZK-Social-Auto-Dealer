import { FormEvent, useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../lib/auth";

export default function Login() {
  const { me, login, register } = useAuth();
  const nav = useNavigate();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [f, setF] = useState({ firstName: "", lastName: "", username: "", email: "", password: "" });
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  if (me) return <Navigate to="/" replace />;
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF({ ...f, [k]: e.target.value });

  async function submit(e: FormEvent) {
    e.preventDefault(); setErr(""); setBusy(true);
    try { mode === "login" ? await login(f.email, f.password) : await register(f); nav("/"); }
    catch (x: any) { setErr(x.message); } finally { setBusy(false); }
  }

  return (
    <div className="auth">
      <h1>{mode === "login" ? "Welcome back" : "Join ZK Auto"}</h1>
      <p className="muted">Browse the lot, buy a car, and share the drive with friends.</p>
      <form onSubmit={submit} className="card form">
        {mode === "register" && (
          <>
            <div className="row">
              <label>First name<input required value={f.firstName} onChange={set("firstName")} /></label>
              <label>Last name<input required value={f.lastName} onChange={set("lastName")} /></label>
            </div>
            <label>Username<input required minLength={3} value={f.username} onChange={set("username")} /></label>
          </>
        )}
        <label>Email<input type="email" required value={f.email} onChange={set("email")} autoComplete="email" /></label>
        <label>Password<input type="password" required minLength={mode === "register" ? 8 : 1} value={f.password} onChange={set("password")} autoComplete={mode === "login" ? "current-password" : "new-password"} /></label>
        {err && <p className="error" role="alert">{err}</p>}
        <button className="btn primary" disabled={busy}>{mode === "login" ? "Sign in" : "Create account"}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === "login" ? "register" : "login"); setErr(""); }}>
          {mode === "login" ? "New here? Create an account" : "Have an account? Sign in"}
        </button>
      </form>
      {/* <p className="muted small">Demo data: sign in as <code>alan.s@gmail.com</code> with <code>Password123!</code></p> */}
    </div>
  );
}
