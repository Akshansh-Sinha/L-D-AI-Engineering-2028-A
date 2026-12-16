import React, { useReducer } from "react";
import { reducer, initState } from "./chatState.js";
import { sendChat } from "./api.js";

export default function App() {
  // Lazy initializer: one random UUID for the first chat, not a fresh ID per render/request.
  const [state, dispatch] = useReducer(reducer, undefined, () => initState(crypto.randomUUID()));
  const active = state.chats[state.activeId];
  const busy = state.pending !== null;

  async function submit(e) {
    e.preventDefault();
    const id = state.activeId; // capture the originating chat before awaiting
    const prompt = state.input.trim();
    if (!prompt || busy) return;
    dispatch({ type: "send", id, prompt });
    try {
      const data = await sendChat(id, prompt);
      dispatch({ type: "reply", id, response: data.response });
    } catch (err) {
      dispatch({ type: "fail", id, message: err.message });
    }
  }

  return (
    <div className="layout">
      <aside>
        <button disabled={busy} onClick={() => dispatch({ type: "new", id: crypto.randomUUID() })}>+ New chat</button>
        {state.order.map((id) => (
          <button key={id} disabled={busy} className={id === state.activeId ? "on" : ""} onClick={() => dispatch({ type: "select", id })}>
            {state.chats[id].title}
          </button>
        ))}
        <small>Chats live in this page only; a refresh clears the list.</small>
      </aside>
      <main>
        <small>Conversation ID: {active.id}</small>
        <div className="log" aria-live="polite">
          {active.messages.map((m, i) => <div key={i} className={"msg " + m.role}>{m.content}</div>)}
          {busy && state.pending === active.id && <div className="msg assistant">Thinking…</div>}
        </div>
        <form onSubmit={submit}>
          <input value={state.input} disabled={busy} placeholder="Ask your tutor…" onChange={(e) => dispatch({ type: "input", value: e.target.value })} />
          <button disabled={busy || !state.input.trim()}>Send</button>
        </form>
      </main>
    </div>
  );
}
