import React, { useState } from "react";
import { api } from "../services/api.js";

export default function Auth({ onSuccess }) {
  const [signup, setSignup] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit(event) {
    event.preventDefault();
    if (busy) return;
    const credentials = Object.fromEntries(new FormData(event.currentTarget));
    setBusy(true);
    setError("");
    try {
      onSuccess(await api(signup ? "/auth/signup" : "/auth/login", "POST", credentials));
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth">
      <section className="panel">
        <div className="brand">StudyPilot <span>AI</span></div>
        <h1>{signup ? "Create your account" : "Welcome back"}</h1>
        <p>Keep your goals, plans and conversations in one place.</p>
        {error && <p role="alert" className="error">{error}</p>}
        <form onSubmit={submit} key={String(signup)}>
          <label>Email
            <input name="email" type="email" autoComplete="email" maxLength={254} required />
          </label>
          <label>Password
            <input name="password" type="password" minLength={8} maxLength={128}
              autoComplete={signup ? "new-password" : "current-password"} required />
          </label>
          {signup && <small>Use at least 8 characters and at most 72 UTF-8 bytes.</small>}
          <button disabled={busy}>{busy ? "Please wait…" : signup ? "Create account" : "Sign in"}</button>
          <button className="secondary" disabled={busy} type="button"
            onClick={() => { setSignup(!signup); setError(""); }}>
            {signup ? "Already registered? Sign in" : "New here? Create account"}
          </button>
        </form>
      </section>
    </main>
  );
}
