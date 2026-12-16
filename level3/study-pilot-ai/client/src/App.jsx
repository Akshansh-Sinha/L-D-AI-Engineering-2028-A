import React, { useState, useEffect } from "react";
import { api } from "./services/api.js";
import Dashboard from "./pages/Dashboard.jsx";
import Goals from "./pages/Goals.jsx";
import Plans from "./pages/Plans.jsx";
import Chat from "./pages/Chat.jsx";
import Auth from "./pages/Auth.jsx";

export default function App() {
  const [user, setUser] = useState(undefined);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let active = true;
    const reset = () => setUser(null);
    const sync = event => {
      if (event.key === "studyPilot.session") window.location.reload();
    };
    window.addEventListener("session-ended", reset);
    window.addEventListener("storage", sync);
    api("/auth/me").then(data => active && setUser(data)).catch(err => {
      if (!active) return;
      if (err.status === 401) reset();
      else setFailed(true);
    });
    return () => {
      active = false;
      window.removeEventListener("session-ended", reset);
      window.removeEventListener("storage", sync);
    };
  }, []);

  function changeAccount(account) {
    setUser(account);
    localStorage.setItem("studyPilot.session", String(Date.now()));
  }

  if (failed) return <main>Cannot reach StudyPilot. <button onClick={() => window.location.reload()}>Retry</button></main>;
  if (user === undefined) return <main>Checking session…</main>;
  if (!user) return <Auth onSuccess={changeAccount} />;
  return <Workspace key={user.id} user={user} onLogout={() => changeAccount(null)} />;
}

function Workspace({ user, onLogout }) {
  async function logout() {
    try {
      await api("/auth/logout", "POST");
      onLogout();
    } catch (err) {
      setError(err.message);
    }
  }

  const [page, setPage] = useState("Dashboard"),
    [goals, setGoals] = useState([]),
    [plans, setPlans] = useState([]),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function load() {
    const [g, p] = await Promise.all([api("/goals"), api("/plans")]);
    setGoals(g);
    setPlans(p);
  }
  useEffect(() => {
    load().catch((e) => setError(e.message));
  }, []);
  async function run(path, method, body) {
    if (busy) return false;
    setBusy(true);
    setError("");
    try {
      await api(path, method, body);
      await load();
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="layout">
      <aside>
        <div className="brand">
          StudyPilot <span>AI</span>
        </div>
        <small>STUDENT WORKSPACE</small>
        <nav>
          {["Dashboard", "Goals", "Plans", "Assistant"].map((p) => (
            <button
              key={p}
              className={page === p ? "active" : ""}
              onClick={() => setPage(p)}
            >
              {p}
            </button>
          ))}
        </nav>
        <div className="account">
          <small>{user.email}</small>
          <button className="secondary" onClick={logout}>Sign out</button>
        </div>
      </aside>
      <main>
        {error && (
          <div role="alert" className="error">
            {error}{" "}
            <button
              className="secondary"
              onClick={() => {
                setError("");
                load().catch((e) => setError(e.message));
              }}
            >
              Retry / refresh
            </button>
          </div>
        )}
        {busy && <p role="status">Saving…</p>}
        {page === "Dashboard" && (
          <Dashboard goals={goals} plans={plans} navigate={setPage} />
        )}
        {page === "Goals" && <Goals goals={goals} run={run} />}
        {page === "Plans" && <Plans goals={goals} plans={plans} run={run} />}
        {page === "Assistant" && <Chat userId={user.id} plans={plans} />}
      </main>
    </div>
  );
}
