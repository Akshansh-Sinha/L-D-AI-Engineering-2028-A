# Week 3 · Assignment 02 — Multi-Conversation AI Chat UI

React (Vite) client for the Map-backed tutor API. `server/` is Assignment 01's backend (unchanged contract: `POST /api/tutor/chat`).

## Run
```sh
cd server && cp .env.example .env && npm install && npm start   # :8301
cd ../client && npm install && npm run dev                       # :5173, proxies /api
cd client && npm test                                            # reducer tests (no DOM needed)
```

## Design
- `crypto.randomUUID()` is called in a lazy `useReducer` initializer (first chat) and in the **New chat** click handler — never per request.
- State (`src/chatState.js`, pure reducer): `chats` (id → `{id, title, messages}`), `order`, `activeId`, `pending`. The visible transcript is derived from `activeId`.
- The originating ID is captured before `await`; replies and failures are dispatched with that ID. Sending, New chat and switching are also disabled while a request is pending, so two safeguards apply.
- Title = first 40 characters of the first message (no LLM call).
- Failures render as a red error entry — never as an assistant message.
- No persistence: refresh clears the list (server-side Map history for those UUIDs remains until the server restarts, but the UI cannot reach it).

## UI state vs server RAM vs model input
UI state is what you see; the server's Map holds the same turns per ID; the model receives only `system + that ID's history + the current prompt`. Switching chats changes the ID sent, which changes the model input, not just the display.

## Tests / evidence
Reducer tests: new chat has fresh ID/empty transcript, switch restores transcript, first-message title, blocking while pending, late reply routed to originating chat, error ≠ assistant message, empty input ignored. The server's offline tests are included. Browser Network-tab/Postman evidence (same UUID in both requests, 502 display) was **not** captured here — the UI was built but not run in a browser against a live model.
