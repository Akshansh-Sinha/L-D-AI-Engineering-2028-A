# Week 1 · Assignment 04 — AI University Helpdesk Agent

LangChain agent with one custom tool (`get_university_information`, Zod schema). No Tavily.

## Run
```sh
cp .env.example .env   # GEMINI_API_KEY
npm install && npm start   # http://localhost:8104
npm test                   # offline
```

## API
`POST /helpdesk/chat` — `{ "prompt": "..." }` → 200 `{ "response": "..." }` · 400 blank prompt · 502 failure/empty.

## Design
- `src/lookup.js` is plain, AI-free JavaScript (normalised matching, explicit not-found result) and is unit-tested directly.
- `src/tools.js` wraps it with `tool()` + `z.object({ topic: z.string() })`; every execution logs `[tool] ... topic="..."` to the terminal.
- The system prompt names the topics but does **not** contain the policies, so facts must come from the tool. Data lives in `src/data.js`; change it and answers change without retraining.
- Only the final AI message is returned; tool traffic stays server-side.

## Evidence
Offline: lookup (exact/paraphrase/unknown), tool `invoke` with valid, invalid-type and unknown input, endpoint validation and failure paths. Live acceptance prompts (9 PM library, fees, 70% attendance, fees+exams, Wi-Fi password, 9.2 CGPA) need a Gemini key and were **not run** here.
