import { useEffect, useState } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { adminFetch, sessionPath } from "./adminFetch";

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
      <div className="notes-admin-filter-buttons nl-admin-nav" style={{ justifyContent: "flex-end", padding: "1rem" }}>
        {error && <span role="alert">{error}</span>}
        <NavLink to="/admin/news">News</NavLink>
        <NavLink to="/admin/newsletter">Newsletter</NavLink>
        <button type="button" disabled={busy} onClick={signOut}>Sign out</button>
      </div>
    ) : (
      <div className="notes-page" style={{ maxWidth: 480 }}>
        <form className="notes-admin-panel" onSubmit={signIn}>
          <h1>News admin</h1>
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
