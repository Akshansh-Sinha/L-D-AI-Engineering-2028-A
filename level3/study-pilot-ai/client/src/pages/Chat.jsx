import React, { useEffect, useRef, useState } from "react";
import { api } from "../services/api.js";

const path = "/ai/conversations";


export default function Chat({ plans, userId }) {
  const key = "studyPilot.activeChat." + userId;
  const [list, setList] = useState([]);
  const [thread, setThread] = useState(null);
  const [planId, setPlanId] = useState("");
  const [prompt, setPrompt] = useState("");
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const transcript = useRef(null);

  function select(item) {
    setThread(item);
    setPlanId(item?.planId || "");
    setPrompt("");
    if (item) localStorage.setItem(key, item._id);
    else localStorage.removeItem(key);
  }

  useEffect(() => {
    let active = true;
    async function restore() {
      const rows = await api(path);
      if (!active) return;
      setList(rows);
      const id = localStorage.getItem(key);
      if (rows.some(row => row._id === id)) {
        const item = await api(path + "/" + id);
        if (active) select(item);
      }
    }
    restore().catch(err => active && setError(err.message))
      .finally(() => active && setBusy(false));
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const box = transcript.current;
    if (box) box.scrollTop = box.scrollHeight;
  }, [thread, busy]);

  async function run(action) {
    if (busy) return;
    setBusy(true);
    setError("");
    try { await action(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }

  function remove() {
    if (!window.confirm("Permanently delete this conversation?")) return;
    run(async () => {
      await api(path + "/" + thread._id, "DELETE");
      setList(rows => rows.filter(row => row._id !== thread._id));
      select(null);
    });
  }

  function send(event) {
    event.preventDefault();
    const text = prompt.trim();
    if (!text) return;
    run(async () => {
      let current = thread;
      if (!current) {
        current = await api(path, "POST", { planId: planId || null });
        setThread(current);
        setList(rows => [current, ...rows]);
        localStorage.setItem(key, current._id);
      }
      const { title, response } = await api("/ai/chat", "POST", {
        conversationId: current._id, prompt: text,
      });
      setThread({ ...current, title, messages: [...current.messages,
        { role: "user", content: text }, { role: "assistant", content: response },
      ] });
      setList(rows => [{ _id: current._id, title }, ...rows.filter(row => row._id !== current._id)]);
      setPrompt("");
    });
  }

  return (
    <>
      <h1>Study assistant</h1>
      <div className="chat-grid">
        <section className="panel chat-list" aria-label="Conversations">
          <button disabled={busy} onClick={() => run(() => select(null))}>+ New chat</button>
          {list.map(row => (
            <button key={row._id} disabled={busy} className="secondary"
              aria-pressed={thread?._id === row._id}
              onClick={() => run(async () => select(await api(path + "/" + row._id)))}>
              {row.title}
            </button>
          ))}
        </section>
        <section className="panel">
          <label>Study plan for this chat
            <select disabled={busy || !!thread} value={planId} onChange={e => setPlanId(e.target.value)}>
              <option value="">General study help</option>
              {plans.map(plan => <option key={plan._id} value={plan._id}>{plan.title}</option>)}
              {planId && !plans.some(p => p._id === planId) && <option value={planId}>Plan unavailable</option>}
            </select>
          </label>
          <small>Selected plan and goal details are shared with Gemini. Start a new chat to switch plans.</small>
          <div className="messages" ref={transcript} role="log">
            {thread?.messages.map((m, i) => (
              <div className="bubble" key={i}>
                <strong>{m.role === "user" ? "You" : "StudyPilot"}</strong>
                <p>{m.content}</p>
              </div>
            ))}
            {busy && <p role="status">Working…</p>}
          </div>
          {error && <div className="error" role="alert">{error}</div>}
          <form onSubmit={send}>
            <textarea aria-label="Message" placeholder="Ask a study question…" maxLength={4000}
              disabled={busy} value={prompt} onChange={e => setPrompt(e.target.value)} />
            <div className="actions">
              <button disabled={busy || !prompt.trim()}>Send</button>
              {thread && <button className="danger" disabled={busy} type="button" onClick={remove}>Delete chat</button>}
            </div>
          </form>
        </section>
      </div>
    </>
  );
}
