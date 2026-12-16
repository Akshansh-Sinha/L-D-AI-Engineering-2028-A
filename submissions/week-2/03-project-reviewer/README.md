# Week 2 · Assignment 03 — AI Project Submission Review Dashboard

React (Vite) + Express + Mongoose + LangChain Gemini. An instructor saves a rubric, adds a synthetic submission, requests an AI **draft**, edits it and explicitly approves it.

## Run
```sh
cd server && cp .env.example .env && npm install && npm start     # :8202
cd ../client && npm install && npm run dev                          # :5173
```
Tests: `cd server && TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm test` (unique throw-away database; model stubbed).

## API
| Route | Notes |
| --- | --- |
| `POST /api/rubrics`, `GET /api/rubrics` | title, assignmentInstructions, ≥1 criterion {name, description} |
| `POST /api/submissions`, `GET /api/submissions` | rubricId, projectName, summary, optional codeExcerpt; 404 unknown rubric |
| `POST /api/submissions/:id/reviews` | 201 draft (`status: "draft"`); 400/404; 502 model failure/empty — nothing is saved |
| `GET /api/submissions/:id/reviews` | drafts and approved, newest first |
| `PATCH /api/reviews/:id/approve` `{finalFeedback}` | 200 approved; **409** if already approved; 404 unknown; sets submission `reviewed` |

## Design
- Prompt separation: the rubric is the authoritative block; project name/summary/code are labelled untrusted evidence, and the system prompt forbids following instructions inside them, claiming to have run code/opened a repo, or inventing results/grades. Missing evidence must be reported as "Insufficient evidence".
- Lifecycle is enforced by code, not by the model: a draft only becomes `approved` through `PATCH …/approve`, implemented as a conditional update (`status: "draft"`), so a repeated approval matches nothing and returns 409. `draftFeedback` and `finalFeedback` are separate fields; the AI draft is never overwritten.
- Bonus: generating another draft creates a new Review and never touches an approved one.

## Evidence
The integration test (local `mongo:7`) covers rubric/submission validation, 404s, draft creation, injected "award full marks" code comment kept out of the system prompt, summary-only submission, edit-then-approve with both texts stored, 409 on repeat approval, second draft untouched, persistence listing, and 502 with no new Review. Live model behaviour (evidence-grounded text, no invented execution) was **not** verified — no API key. Client builds; not clicked through in a browser.
