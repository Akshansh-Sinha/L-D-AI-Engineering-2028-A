# Week 3 · Assignment 01 — Memory-Enabled Coding Tutor

Express + LangChain Gemini. The LLM is stateless; **this application** stores history and sends it on every request.

## Run
```sh
cp .env.example .env && npm install && npm start   # :8301
npm test                                            # offline, model stubbed
npm run demo                                        # prints model inputs at each milestone
```

## Milestones (`src/`)
1. **Stateless** — `buildMessages([], prompt)`: system + current prompt only; follow-ups fail.
2. **Global array** — `memory/arrayMemory.js`: one array shared by all IDs. Kept only to demonstrate the risk (`npm run demo`, and a unit test): chat B can read chat A.
3. **Map** — `memory/mapMemory.js`: `Map<conversationId, messages[]>`, its own service. Used by the server.

## API
- `POST /api/tutor/chat` `{conversationId, prompt}` → 200 `{conversationId, response}`; 400 invalid (ID 1–100 of `[A-Za-z0-9_-]`, prompt 1–4000 chars; model not called); 502 provider failure or empty text.
- `DELETE /api/tutor/conversations/:id` → 204; the ID starts empty afterwards; other conversations untouched.

## Context assembly
`system prompt → stored history for this ID (chronological) → current prompt`. The current prompt is added to memory only **after** a successful, non-empty answer, so it appears once in the input and a failed turn leaves history unchanged.

## Limits (be honest about them)
- IDs partition history; they are **not authentication** — anyone who guesses an ID can read/clear it.
- Memory is RAM: restarting the server loses everything.
- History grows without bound (cost, latency, context limit); no windowing/summarising yet (later class).
- Two simultaneous requests with the same ID can interleave (both read the same history before either writes). Single-user classroom app.

## Test evidence
`npm test` (offline): follow-up ordering and single prompt, two-ID isolation, clear one/keep other, 400s with no model call, 502 leaves history unchanged, empty text → 502, restart forgets, array risk, Map copies. Live Gemini scenarios (JavaScript vs Python recall) were **not** run — no API key.
