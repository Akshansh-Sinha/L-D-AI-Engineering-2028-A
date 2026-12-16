// MILESTONE 2 (demonstration only, not used by the server): ONE array shared by everybody.
// Any conversation ID sees every other conversation's messages.
const history = [];
export const arrayMemory = {
  get: (_conversationId) => history.map((m) => ({ ...m })), // the ID is ignored — that is the bug
  append: (_conversationId, user, assistant) => {
    history.push({ role: "user", content: user }, { role: "assistant", content: assistant });
  },
  clear: () => { history.length = 0; },
};
