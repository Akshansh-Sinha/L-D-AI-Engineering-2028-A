import React, { useState } from "react";
import { api } from "../services/api.js";

// Preview an AI plan, edit the draft, then confirm. Preview never saves.
export default function PlanPreview({ goals, run }) {
  const [goalId, setGoalId] = useState("");
  const [preview, setPreview] = useState(null); // { goalVersion, days, availableHours }
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  function chooseGoal(id) {
    setGoalId(id); // a different goal makes any existing preview stale
    setPreview(null);
    setDraft("");
    setError("");
  }

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const data = await api("/plans/preview", "POST", { goalId });
      setPreview(data);
      setDraft(data.generatedPlan);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function confirm() {
    setBusy(true);
    setError("");
    try {
      await api("/plans/confirm", "POST", { goalId, goalVersion: preview.goalVersion, generatedPlan: draft });
      setPreview(null);
      setDraft("");
      await run("/plans", "GET"); // refresh the list through the existing helper
    } catch (err) {
      if (err.status === 409) setPreview(null); // stale: force a new preview
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="panel">
      <h2>Preview an AI plan</h2>
      <label>
        Study goal
        <select value={goalId} disabled={busy} onChange={(e) => chooseGoal(e.target.value)}>
          <option value="">Select a goal</option>
          {goals.map((g) => (
            <option key={g._id} value={g._id}>{g.subject}</option>
          ))}
        </select>
      </label>
      {error && <p role="alert">{error}</p>}
      <div className="actions">
        <button type="button" disabled={!goalId || busy} onClick={generate}>
          {busy && !preview ? "Generating…" : preview ? "Regenerate preview" : "Preview plan"}
        </button>
      </div>
      {preview && (
        <>
          <small>
            {preview.days} day(s) · {preview.availableHours} hours available. Not saved yet — edit if you like.
          </small>
          <textarea rows={14} value={draft} disabled={busy} onChange={(e) => setDraft(e.target.value)} />
          <div className="actions">
            <button type="button" disabled={busy || !draft.trim()} onClick={confirm}>Save this plan</button>
            <button type="button" className="secondary" disabled={busy} onClick={() => chooseGoal(goalId)}>Discard</button>
          </div>
        </>
      )}
    </section>
  );
}
