import React, { useState } from "react";
import { api } from "../services/api.js";

export default function ChecklistPreview({ plan, run }) {
  const [suggestions, setSuggestions] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function generate() {
    setBusy(true);
    setError("");
    try {
      const data = await api("/plans/" + plan._id + "/task-preview", "POST", {});
      setSuggestions(data.tasks);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    setSuggestions([]);
    setError("");
  }

  async function saveTasks() {
    setBusy(true);
    setError("");
    try {
      const tasks = suggestions.map((task) => ({
        title: task.title,
        completed: false,
      }));
      const saved = await run("/plans/" + plan._id, "PATCH", { tasks });
      if (saved) {
        setSuggestions([]);
      } else {
        setError("Save could not be confirmed. Check the plan before retrying.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <section>
      {error && <p role="alert">{error}</p>}
      {suggestions.length === 0 ? (
        <button type="button" disabled={busy} onClick={generate}>
          {busy ? "Generating…" : "Generate checklist"}
        </button>
      ) : (
        <div>
          <h3>Suggested tasks</h3>
          <ol>
            {suggestions.map((task) => (
              <li key={task.title}>{task.title}</li>
            ))}
          </ol>
          <div className="actions">
            <button type="button" disabled={busy} onClick={saveTasks}>
              {busy ? "Saving…" : "Save tasks"}
            </button>
            <button type="button" className="secondary" disabled={busy} onClick={cancel}>
              Cancel
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
