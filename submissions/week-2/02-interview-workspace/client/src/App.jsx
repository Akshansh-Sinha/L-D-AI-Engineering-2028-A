import React, { useEffect, useState } from "react";
import { api } from "./api.js";

export default function App() {
  const [tab, setTab] = useState("Profiles");
  const [profiles, setProfiles] = useState([]);
  const [profileId, setProfileId] = useState("");
  const [error, setError] = useState("");

  async function loadProfiles() {
    try {
      const rows = await api("/profiles");
      setProfiles(rows);
      setProfileId((cur) => cur || rows[0]?._id || "");
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { loadProfiles(); }, []);

  return (
    <>
      <h1>Interview Prep Workspace</h1>
      <nav>
        {["Profiles", "Practice", "History"].map((t) => (
          <button key={t} className={tab === t ? "on" : ""} onClick={() => setTab(t)}>{t}</button>
        ))}
      </nav>
      {error && <p className="err" role="alert">{error}</p>}
      {tab !== "Profiles" && (
        <label>Profile
          <select value={profileId} onChange={(e) => setProfileId(e.target.value)}>
            {profiles.map((p) => <option key={p._id} value={p._id}>{p.role} · {p.experienceLevel}</option>)}
          </select>
        </label>
      )}
      {tab === "Profiles" && <ProfilesPage profiles={profiles} onCreated={loadProfiles} setError={setError} />}
      {tab === "Practice" && <PracticePage key={profileId} profileId={profileId} setError={setError} />}
      {tab === "History" && <HistoryPage key={profileId} profileId={profileId} setError={setError} />}
    </>
  );
}

function ProfilesPage({ profiles, onCreated, setError }) {
  const [role, setRole] = useState("");
  const [level, setLevel] = useState("Beginner");
  const [topics, setTopics] = useState("");
  async function submit(e) {
    e.preventDefault();
    setError("");
    try {
      await api("/profiles", "POST", { role, experienceLevel: level, topics: topics.split(",").map((t) => t.trim()).filter(Boolean) });
      setRole(""); setTopics("");
      onCreated();
    } catch (err) { setError(err.message); }
  }
  return (
    <section>
      <h2>Create profile</h2>
      <form onSubmit={submit}>
        <label>Role<input required value={role} onChange={(e) => setRole(e.target.value)} /></label>
        <label>Level
          <select value={level} onChange={(e) => setLevel(e.target.value)}>
            {["Beginner", "Intermediate", "Advanced"].map((l) => <option key={l}>{l}</option>)}
          </select>
        </label>
        <label>Topics (comma separated)<input required value={topics} onChange={(e) => setTopics(e.target.value)} /></label>
        <button>Save profile</button>
      </form>
      <h3>Saved profiles</h3>
      <ul>{profiles.map((p) => <li key={p._id}>{p.role} · {p.experienceLevel} · {p.topics.join(", ")}</li>)}</ul>
    </section>
  );
}

function PracticePage({ profileId, setError }) {
  const [count, setCount] = useState(5);
  const [set, setSet] = useState(null);
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [rubric, setRubric] = useState("conceptual");
  const [review, setReview] = useState(null);
  const [busy, setBusy] = useState("");

  async function act(name, fn) {
    setBusy(name); setError("");
    try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(""); }
  }
  return (
    <>
      <section>
        <h2>Generate questions</h2>
        <label>How many (1–10)<input type="number" min="1" max="10" value={count} onChange={(e) => setCount(Number(e.target.value))} /></label>
        <button disabled={!profileId || busy} onClick={() => act("gen", async () => setSet(await api("/practice/generate", "POST", { profileId, questionCount: count })))}>
          {busy === "gen" ? "Generating…" : "Generate"}
        </button>
        {set && <pre>{set.questionsText}</pre>}
      </section>
      <section>
        <h2>Get feedback on an answer</h2>
        <label>Question<input value={question} onChange={(e) => setQuestion(e.target.value)} /></label>
        <label>Your answer<textarea rows={6} value={answer} onChange={(e) => setAnswer(e.target.value)} /></label>
        <label>Rubric
          <select value={rubric} onChange={(e) => setRubric(e.target.value)}>
            <option value="conceptual">Conceptual</option><option value="coding">Coding</option>
          </select>
        </label>
        <button disabled={!profileId || !question.trim() || !answer.trim() || busy}
          onClick={() => act("rev", async () => setReview(await api("/practice/review", "POST", { profileId, question, answer, rubric })))}>
          {busy === "rev" ? "Evaluating…" : "Evaluate"}
        </button>
        {review && <pre>{review.feedback}</pre>}
      </section>
    </>
  );
}

function HistoryPage({ profileId, setError }) {
  const [rows, setRows] = useState([]);
  useEffect(() => {
    if (!profileId) return;
    api(`/profiles/${profileId}/reviews`).then(setRows).catch((e) => setError(e.message));
  }, [profileId]);
  return (
    <section>
      <h2>Saved feedback</h2>
      {!rows.length && <p>No reviews yet.</p>}
      {rows.map((r) => (
        <article key={r._id}>
          <h3>{r.question}</h3>
          <small>{new Date(r.createdAt).toLocaleString()} · {r.rubric}</small>
          <p><b>Your answer:</b> {r.answer}</p>
          <pre>{r.feedback}</pre>
        </article>
      ))}
    </section>
  );
}
