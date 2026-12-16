# Week 3 · Assignment 03 — Persistent AI Conversation History

Express + Mongoose + LangChain Gemini. Upgrades Assignment 01's in-RAM Map to MongoDB and adds history read APIs.

## Run
```sh
cp .env.example .env && npm install && npm start   # :8303
TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm test  # unique throw-away database; model stubbed; DB test skipped if unset
```

## Data
| Collection | Fields |
| --- | --- |
| `Conversation` | `_id` (string conversation ID), `title` (first prompt, ≤100 chars, set once), `createdAt`, `updatedAt` |
| `Message` | `_id` ObjectId, `conversationId` (string, plain reference — **not** an enforced foreign key), `role`, `content`, timestamps |

Compound index on `Message`: `{ conversationId: 1, createdAt: 1, _id: 1 }`.

## API
- `POST /api/tutor/chat` `{conversationId, prompt}` → 200 `{conversationId, response}`; 400 invalid; 502 provider failure/empty; 500 database failure.
- `GET /api/conversations` → `[{id, title, updatedAt}]`, most recently updated first.
- `GET /api/conversations/:id/messages` → `{conversationId, messages:[{role, content}]}` chronological; 400 bad ID; 404 unknown; 500 DB failure. Neither GET calls the model.

## How history reaches the model
`Message.find({conversationId}).sort({createdAt:1,_id:1}).select("role content -_id").lean()` returns plain `{role, content}` objects, which are placed between the system prompt and the current prompt (`system → history → prompt`). Stored data alone gives the model nothing; the app must send it each time.

## Successful-turn write
After a successful non-empty answer: `Conversation.updateOne(..., {$setOnInsert:{title}}, {upsert:true})` (original title kept; `updatedAt` refreshed), then `Message.insertMany` of the user and assistant messages (1 ms apart; `_id` is the tie-breaker). Writes are awaited before success is returned. **This is not atomic**: if the second write fails the conversation row can exist without that turn (client gets 500 and may retry). Provider errors (502) occur before any write, so a failed generation leaves no trace.

## Limits
IDs are not authorization (anyone with an ID reads it). Concurrent turns with one ID can read the same history and interleave. History is unbounded, so cost/latency/context grow; no windowing or summarisation (future class). Use synthetic data only.

## Evidence (integration test on local `mongo:7`)
Fresh ID → 1 conversation + 2 messages; second turn → same title, 4 messages, history sent in order; different ID isolated; simulated restart (disconnect, reconnect, new app) still uses stored history; list ordering and titles; ordered message read, 404/400; GET routes make no model call; 400 without model call; 502 writes nothing; DB down → controlled 500. Live Gemini replies were **not** exercised (no key). The optional bonus (wiring GET routes into the Assignment 02 UI) is not done.
