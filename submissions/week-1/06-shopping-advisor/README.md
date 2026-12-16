# Week 1 · Assignment 06 — AI Shopping Advisor & Market Comparison Agent

LangChain agent combining three internal tools, Tavily external search and an optional bundle calculator.

## Run
```sh
cp .env.example .env   # GEMINI_API_KEY, TAVILY_API_KEY
npm install && npm start   # http://localhost:8106
npm test                   # offline
```

## API
`POST /shopping/chat` — `{ "prompt": "..." }` → 200 `{ "response": "..." }` · 400 blank prompt · 502 failure/empty.

## Tools
| Tool | Role |
| --- | --- |
| `search_product(productName)` | exact then partial lookup; flags ambiguity |
| `filter_products(category, maxPrice?, minRamGB?)` | `maxPrice` inclusive; RAM parsed from `"16GB"`; products without RAM never match a RAM filter; returns stock metadata incl. out-of-stock |
| `check_stock(productName)` | availability |
| `calculate_bundle(items[{name,quantity}], budget?)` | bonus; JS arithmetic, validates stock |
| Tavily | external research only |

The system prompt separates store facts from external findings, forbids selling out-of-stock items, requires real URLs and a "not like-for-like" disclaimer when models are unspecified, and says not to search the web for routine store lookups. Tool calls are logged to the terminal so you can confirm no needless web search.

## Evidence
Offline tests cover the business rules (price == budget, zero stock, RAM edge cases, unknown product), bundle bonus, tool-schema rejection and endpoint failures. Live workflows (MacBook price, Dell availability, 16GB recommendation, ASUS vs online prices, laptop + accessories budget, OS question) need API keys and were **not run** here.
