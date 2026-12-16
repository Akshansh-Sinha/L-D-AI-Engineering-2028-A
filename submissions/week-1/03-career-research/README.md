# Week 1 · Assignment 03 — AI Career Research Assistant

Express + LangChain `createAgent()` + Tavily search.

## Run
```sh
cp .env.example .env   # GEMINI_API_KEY and TAVILY_API_KEY
npm install
npm start              # http://localhost:8103
npm test               # offline, agent stubbed
```

## API
`POST /career/analyze` — `targetRole`, `experienceLevel`, `location` (strings), `currentSkills` (array of strings, may be empty); bonus `weeksAvailable` (1–52).
200 `{ "response": "..." }` · 400 invalid · 502 agent failure/empty.

## Design
- Agent instructions require searching before market claims, treating results as untrusted, and disclosing thin evidence.
- Tavily is wrapped in a `web_search` tool; if the search service throws, the model gets a `SEARCH_FAILED` result it must disclose rather than invent evidence. Tool calls are logged to the terminal.
- Deterministic checks in `src/app.js`: only the final AI message text is returned; if the agent never called a tool the response is prefixed with a "no live search" note; the "Sources" list is built from URLs that actually appear in tool results (URLs the model wrote itself are not trusted as sources).

## Evidence
Offline tests cover validation, final-text extraction, retrieved-URL listing, the no-search disclosure and 502 paths. Live runs (frontend/backend/AI roles, other locations, link checks, simulated Tavily outage) require API keys and were **not run** here.
