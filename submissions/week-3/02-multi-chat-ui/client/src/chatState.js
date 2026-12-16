// Pure state logic (no React) so it can be tested with `node --test`.
// UI state != server RAM != what is finally sent to the LLM: this file only models the UI.
export const newChatRecord = (id) => ({ id, title: "New chat", messages: [] });

export function initState(id) {
  return { chats: { [id]: newChatRecord(id) }, order: [id], activeId: id, pending: null, input: "" };
}

const patchChat = (state, id, fn) =>
  state.chats[id] ? { ...state, chats: { ...state.chats, [id]: fn(state.chats[id]) } } : state;

export function reducer(state, action) {
  switch (action.type) {
    case "new": // action.id was created by crypto.randomUUID() in the click handler
      if (state.pending) return state;
      return { ...state, chats: { ...state.chats, [action.id]: newChatRecord(action.id) }, order: [action.id, ...state.order], activeId: action.id, input: "" };
    case "select":
      if (state.pending || !state.chats[action.id]) return state;
      return { ...state, activeId: action.id, input: "" };
    case "input":
      return { ...state, input: action.value };
    case "send": { // `id` is captured by the caller BEFORE the network call
      const text = action.prompt.trim();
      if (state.pending || !text) return state;
      const next = patchChat(state, action.id, (c) => ({
        ...c,
        title: c.messages.length === 0 ? text.slice(0, 40) : c.title, // first-message title, no LLM
        messages: [...c.messages, { role: "user", content: text }],
      }));
      return { ...next, pending: action.id, input: "" };
    }
    case "reply": // routed by the originating id, never by whatever is active now
      return { ...patchChat(state, action.id, (c) => ({ ...c, messages: [...c.messages, { role: "assistant", content: action.response }] })), pending: null };
    case "fail": // shown as an error, never as an assistant reply
      return { ...patchChat(state, action.id, (c) => ({ ...c, messages: [...c.messages, { role: "error", content: action.message }] })), pending: null };
    default:
      return state;
  }
}
