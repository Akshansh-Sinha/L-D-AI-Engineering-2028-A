# Week 2 · Assignment 02 — AI Interview Preparation Workspace

React (Vite) + Express + Mongoose + LangChain Gemini.

## Run
```sh
cd server && cp .env.example .env   # GEMINI_API_KEY, MONGO_URI
npm install && npm start            # :8201
cd ../client && npm install && npm run dev   # :5173 (proxies /api)
```
Tests: `cd server && TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm test` (creates and drops a unique database; model stubbed; skipped when the variable is unset).

## Collections
`InterviewProfile{role, experienceLevel, topics[]}`, `PracticeSet{profileId, questionsText, createdAt}`, `AnswerReview{profileId, question, answer, rubric, feedback, createdAt}`.

## API
| Route | Result |
| --- | --- |
| `POST /api/profiles` | 201, 400 invalid |
| `GET /api/profiles` | 200 list |
| `POST /api/practice/generate` `{profileId, questionCount 1–10}` | 201 saved PracticeSet; 400/404 before any model call; 502 provider failure/empty (nothing saved) |
| `POST /api/practice/review` `{profileId, question, answer, rubric?}` | 201 saved AnswerReview; same error rules |
| `GET /api/profiles/:id/reviews` | 200 list, newest first; 400/404 |
| `GET /api/profiles/:id/practice` | 200 saved question sets |

## What the model does vs. what code enforces
The model writes questions and feedback. JavaScript validates counts/levels/IDs, loads the **saved** profile on every call (the model has no memory of earlier calls), keeps interviewer and evaluator system prompts separate, passes the candidate answer only as data in the user message, rejects empty output, and writes to MongoDB only after a successful non-empty response. Saving a review is a stored record, not chatbot conversation memory. Bonus: `rubric` selects *conceptual* vs *coding* evaluation criteria.

## Evidence
The integration test (run against a local `mongo:7`) covers profile validation, level-dependent context, 1–10 count bounds, 404/400 with no model call, injection text isolated from the system prompt, distinct coding rubric, persisted newest-first history, and 502 with no documents created. Live Gemini output quality was **not** checked (no API key). Client builds; the UI was not clicked through in a browser.
