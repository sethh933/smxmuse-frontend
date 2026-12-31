import { useEffect, useState } from "react";
import { Link, NavLink, Outlet } from "react-router-dom";
import { adminFetch, sessionPath } from "./adminFetch";
import Seo from "./SiteSeo";
import "./styles/admin.css";

const tools = [
  { name: "News", path: "/admin/news", description: "Write race recaps, edit articles and publish news.",
    icon: "M4 3h14v16a2 2 0 0 0 4 0V8h-4M4 3v16a2 2 0 0 0 2 2h14M8 7h6M8 11h6M8 15h3" },
  { name: "Newsletter", path: "/admin/newsletter", description: "Build Smxmuse Weekly, preview drafts and send test emails.",
    icon: "M4 4h16a2 2 0 0 1 2 2v12a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2ZM2 6l10 7L22 6" },
];

export function AdminDashboard() {
  return <section className="admin-home">
    <Seo title="Admin dashboard" path="/admin" description="Manage Smxmuse content." robots="noindex,nofollow" />
    <h1>Admin dashboard</h1>
    <div className="admin-tools">
      {tools.map(({ name, path, icon, description }) => (
        <Link key={path} to={path} className="admin-tool">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor"
            strokeWidth="1.7" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
            <path d={icon} />
          </svg>
          <h2>{name}</h2>
          <p>{description}</p>
          <span>Manage {name} <b aria-hidden="true">&rarr;</b></span>
        </Link>
      ))}
    </div>
  </section>;
}

export default function AdminSession() {
  const [state, setState] = useState("checking");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    adminFetch(sessionPath, { signal: controller.signal })
      .then(response => {
        if (controller.signal.aborted) return;
        if (!response.ok && response.status !== 401) throw new Error();
        setState(response.ok ? "active" : "login");
      })
      .catch(() => {
        if (controller.signal.aborted) return;
        setError("Could not check your session. Try signing in again.");
        setState("login");
      });
    return () => controller.abort();
  }, []);

  useEffect(() => {
    if (state !== "active") return;
    const expire = () => setState("expired");
    const controller = new AbortController();
    const check = async () => {
      try {
        const result = await adminFetch(sessionPath, { signal: controller.signal });
        if (result.status === 401 && !controller.signal.aborted) expire();
      } catch {
        // A network failure alone does not mean the session ended.
      }
    };
    window.addEventListener("news-session-expired", expire);
    window.addEventListener("focus", check);
    const timer = window.setInterval(check, 60000);
    return () => {
      controller.abort();
      window.removeEventListener("news-session-expired", expire);
      window.removeEventListener("focus", check);
      window.clearInterval(timer);
    };
  }, [state]);

  async function signIn(event) {
    event.preventDefault();
    const input = event.currentTarget.elements.token;
    const token = input.value;
    input.value = "";
    setBusy(true);
    setError("");
    try {
      const response = await adminFetch(sessionPath, {
        method: "POST", headers: { "X-Admin-Token": token }
      });
      if (response.status === 401) return setError("Incorrect admin token.");
      if (!response.ok) throw new Error();
      const check = await adminFetch(sessionPath);
      if (check.status === 401) {
        return setError("Your browser blocked the session cookie. Allow cookies for this site and try again.");
      }
      if (!check.ok) throw new Error();
      setState("active");
    } catch {
      setError("Unable to sign in. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function signOut() {
    setBusy(true);
    setError("");
    try {
      const response = await adminFetch(sessionPath, { method: "DELETE" });
      if (!response.ok) throw new Error();
      setState("login");
    } catch {
      setError("Could not sign out. Please retry before leaving this browser.");
    } finally {
      setBusy(false);
    }
  }

  if (state === "checking") return <p role="status">Checking admin session…</p>;
  return <>
    {state === "active" ? (
      <nav aria-label="Admin" className="admin-tabs">
        <NavLink end to="/admin">Dashboard</NavLink>
        {tools.map(({ name, path }) => <NavLink key={path} to={path}>{name}</NavLink>)}
        <button type="button" disabled={busy} onClick={signOut}>Sign out</button>
        {error && <span role="alert">{error}</span>}
      </nav>
    ) : (
      <div className="notes-page" style={{ maxWidth: 480 }}>
        <form className="notes-admin-panel" onSubmit={signIn}>
          <Seo title="Admin sign in" path="/admin" description="Sign in to Smxmuse." robots="noindex,nofollow" />
          <h1>Smxmuse admin</h1>
          {state === "expired" && <p>Your session ended. Sign in again, then retry your last action.</p>}
          <label>Admin token
            <input name="token" type="password" autoComplete="current-password" required disabled={busy} />
          </label>
          <p>Stay signed in for seven days on this browser.</p>
          {error && <p role="alert">{error}</p>}
          <button disabled={busy} type="submit">{busy ? "Signing in…" : "Sign in"}</button>
        </form>
      </div>
    )}
    {/* Keep unsaved edits mounted during reauthentication. */}
    {(state === "active" || state === "expired") && <div hidden={state !== "active"}><Outlet /></div>}
  </>;
}
