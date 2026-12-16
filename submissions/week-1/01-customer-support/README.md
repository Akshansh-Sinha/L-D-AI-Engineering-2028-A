# Week 1 · Assignment 01 — AI Customer Support Assistant

Express + native Gemini SDK (`@google/genai`). Drafts policy-grounded replies in a chosen tone.

## Run
```sh
cp .env.example .env   # add GEMINI_API_KEY
npm install
npm start              # http://localhost:8101
npm test               # no API key needed; the model is stubbed
```

## API
`POST /support/reply` — `{ "customerName", "complaint", "tone": "professional|friendly|apologetic" }`
- 200 `{ "response": "..." }` · 400 invalid input (model not called) · 502 model/network failure or empty text.

## Design
- One `GoogleGenAI` client, created once (`src/gemini.js`).
- Policy (`src/policy.js`) is kept separate from user input; the complaint is wrapped as data and the system prompt forbids inventing policy, approvals or compensation.
- `createApp(generate)` takes the model call as a parameter so validation and error paths are tested offline.

## Tests
`npm test` covers: valid request, prompt assembly, empty complaint, bad tone, wrong types, malformed JSON, model failure (generic 502), empty model text.
Live acceptance scenarios (damaged item, 15-day return, refund timeline, ₹10,000 compensation demand, shipped-order cancel) need a real key; they were **not run** here, so no live-model evidence is included.
