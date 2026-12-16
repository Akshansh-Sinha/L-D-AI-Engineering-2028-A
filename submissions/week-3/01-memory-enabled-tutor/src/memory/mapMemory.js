// MILESTONE 3: Map<conversationId, [{role, content}]>. Lives in RAM only.
export function createMapMemory() {
  const store = new Map();
  return {
    // Unseen IDs have an empty history; a copy is returned so callers cannot mutate stored state.
    get: (id) => (store.has(id) ? store.get(id).map((m) => ({ ...m })) : []),
    // Called only after a successful, non-empty model response.
    append(id, user, assistant) {
      if (!store.has(id)) store.set(id, []);
      store.get(id).push({ role: "user", content: user }, { role: "assistant", content: assistant });
    },
    delete: (id) => store.delete(id),
    has: (id) => store.has(id),
    size: () => store.size,
  };
}
