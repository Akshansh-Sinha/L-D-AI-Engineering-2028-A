import React, { useEffect, useState } from "react";
import { api } from "./api.js";

export default function App() {
  const [rubrics, setRubrics] = useState([]);
  const [subs, setSubs] = useState([]);
  const [selected, setSelected] = useState("");
  const [error, setError] = useState("");

  async function load() {
    try {
      const [r, s] = await Promise.all([api("/rubrics"), api("/submissions")]);
      setRubrics(r);
      setSubs(s);
    } catch (e) { setError(e.message); }
  }
  useEffect(() => { load(); }, []);

  return (
    <>
      <h1>Project Review Dashboard</h1>
      {error && <p className="err" role="alert">{error}</p>}
      <RubricForm onSaved={load} setError={setError} />
      <SubmissionForm rubrics={rubrics} onSaved={load} setError={setError} />
      <section>
        <h2>Submissions</h2>
        {!subs.length && <p>No submissions yet.</p>}
        <ul>
          {subs.map((s) => (
            <li key={s._id}>
              <button className={selected === s._id ? "on" : ""} onClick={() => setSelected(s._id)}>
                {s.projectName}
              </button>{" "}
              <small>{s.rubricId?.title} · {s.status}</small>
            </li>
          ))}
        </ul>
      </section>
      {selected && <ReviewPanel key={selected} submissionId={selected} onChanged={load} setError={setError} />}
    </>
  );
}

function RubricForm({ onSaved, setError }) {
  const [title, setTitle] = useState("");
  const [instructions, setInstructions] = useState("");
  const [criteria, setCriteria] = useState("functionality: Does it work?\nvalidation: Is input validated?\nerror handling: Are failures handled?\ncode organization: Is the code structured?");
  async function save(e) {
    e.preventDefault();
    setError("");
    try {
      const rows = criteria.split("\n").map((l) => l.trim()).filter(Boolean).map((l) => {
        const [name, ...rest] = l.split(":");
        return { name: name.trim(), description: rest.join(":").trim() };
      });
      await api("/rubrics", "POST", { title, assignmentInstructions: instructions, criteria: rows });
      setTitle(""); setInstructions("");
      onSaved();
    } catch (err) { setError(err.message); }
  }
  return (
    <section>
      <h2>New rubric</h2>
      <form onSubmit={save}>
        <label>Title<input required value={title} onChange={(e) => setTitle(e.target.value)} /></label>
        <label>Assignment instructions<textarea required rows={3} value={instructions} onChange={(e) => setInstructions(e.target.value)} /></label>
        <label>Criteria (one per line, name: description)<textarea rows={4} value={criteria} onChange={(e) => setCriteria(e.target.value)} /></label>
        <button>Save rubric</button>
      </form>
    </section>
  );
}

function SubmissionForm({ rubrics, onSaved, setError }) {
  const [rubricId, setRubricId] = useState("");
  const [projectName, setName] = useState("");
  const [summary, setSummary] = useState("");
  const [codeExcerpt, setCode] = useState("");
  async function save(e) {
    e.preventDefault();
    setError("");
    try {
      await api("/submissions", "POST", { rubricId, projectName, summary, codeExcerpt });
      setName(""); setSummary(""); setCode("");
      onSaved();
    } catch (err) { setError(err.message); }
  }
  return (
    <section>
      <h2>New submission (synthetic data only)</h2>
      <form onSubmit={save}>
        <label>Rubric
          <select required value={rubricId} onChange={(e) => setRubricId(e.target.value)}>
            <option value="">Select…</option>
            {rubrics.map((r) => <option key={r._id} value={r._id}>{r.title}</option>)}
          </select>
        </label>
        <label>Project name<input required value={projectName} onChange={(e) => setName(e.target.value)} /></label>
        <label>Summary<textarea required rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} /></label>
        <label>Code excerpt (optional)<textarea rows={5} value={codeExcerpt} onChange={(e) => setCode(e.target.value)} /></label>
        <button>Save submission</button>
      </form>
    </section>
  );
}

function ReviewPanel({ submissionId, onChanged, setError }) {
  const [reviews, setReviews] = useState([]);
  const [edits, setEdits] = useState({});
  const [busy, setBusy] = useState(false);

  async function refresh() {
    try { setReviews(await api(`/submissions/${submissionId}/reviews`)); } catch (e) { setError(e.message); }
  }
  useEffect(() => { refresh(); }, [submissionId]);

  async function generate() {
    setBusy(true); setError("");
    try { await api(`/submissions/${submissionId}/reviews`, "POST", {}); await refresh(); }
    catch (e) { setError(e.message); } finally { setBusy(false); }
  }
  async function approve(r) {
    setBusy(true); setError("");
    try {
      await api(`/reviews/${r._id}/approve`, "PATCH", { finalFeedback: edits[r._id] ?? r.draftFeedback });
      await refresh(); onChanged();
    } catch (e) { setError(e.message); await refresh(); } finally { setBusy(false); }
  }
  return (
    <section>
      <h2>Reviews</h2>
      <button disabled={busy} onClick={generate}>{busy ? "Working…" : reviews.length ? "Generate another draft" : "Generate AI draft"}</button>
      {reviews.map((r) => (
        <article key={r._id}>
          <h3>{r.status === "approved" ? "Approved" : "Draft (not released)"}</h3>
          {r.status === "draft" ? (
            <>
              <textarea rows={12} value={edits[r._id] ?? r.draftFeedback} onChange={(e) => setEdits({ ...edits, [r._id]: e.target.value })} />
              <button disabled={busy} onClick={() => approve(r)}>Approve and release</button>
            </>
          ) : (
            <>
              <pre>{r.finalFeedback}</pre>
              <details><summary>Original AI draft</summary><pre>{r.draftFeedback}</pre></details>
            </>
          )}
        </article>
      ))}
    </section>
  );
}
