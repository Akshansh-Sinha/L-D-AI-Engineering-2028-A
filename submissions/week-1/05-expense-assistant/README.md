# Week 1 · Assignment 05 — AI Smart Expense Assistant

LangChain agent with four independent Zod-validated tools over in-memory INR expense data.

## Run
```sh
cp .env.example .env   # GEMINI_API_KEY
npm install && npm start   # http://localhost:8105
npm test                   # offline
```

## API
`POST /expenses/chat` — `{ "prompt": "..." }` → 200 `{ "response": "..." }` · 400 blank prompt · 502 failure/empty.

## Tools
`get_total_expenses`, `get_category_expenses(category)`, `get_expense_breakdown`, `get_budget_status(proposedAmount?)`. All arithmetic is in `src/calc.js` (reduce/filter, no mutation); the optional `proposedAmount` lets "can I spend another ₹8,000?" be answered exactly (exceeds by ₹1,500). Unknown categories return an explicit not-found result. Each call is logged (`[tool] name {input}`).

## Evidence
`npm test` checks the reference table (food 2,200 · travel 1,800 · shopping 5,500 · entertainment 2,200 · utilities 1,800 · total 13,500 · remaining 6,500), rent not found, +8,000 case, non-mutation, tool schema rejection and endpoint failure paths. Live agent prompts were **not run** (no API key). The optional `add_expense` bonus is not implemented.
