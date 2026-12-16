# StudyPilot AI

A single-user classroom MERN study planner. React + Vite, Express, Mongoose and MongoDB Atlas. Gemini via LangChain powers plan generation and chat.

## Run locally (Node 20+)
1. In MongoDB Atlas, create a cluster and database user, allow your current IP, and copy the driver connection URI.
2. In server, copy .env.example to .env and set GEMINI_API_KEY and configure MONGO_URI with your actual credentials and database name.
3. Terminal 1: cd server, npm install, npm run dev.
4. Terminal 2: cd client, npm install, npm run dev.
5. Open http://localhost:5173. Vite proxies /api to port 8001. If you change ports, update the proxy and CLIENT_ORIGIN.

Never commit .env. No authentication is implemented: run locally with your own database, not as a shared public deployment.

## Working features
- Dashboard counts, progress and upcoming deadlines
- Create, edit, complete, reopen and delete study goals
- Create, read, edit and delete manual plans; mark individual tasks complete
- Goals with associated plans cannot be deleted until plans are removed
- Assistant interface with loading and error states

## API
GET/POST /api/goals; PATCH/DELETE /api/goals/:id
GET/POST /api/plans; GET/PATCH/DELETE /api/plans/:id
POST /api/plans/generate with goalId (1–30 days including today).

## Persistent chat
- POST /api/ai/conversations with {} or {"planId":"..."} to create a chat. Use its _id as conversationId.
- POST /api/ai/chat with conversationId and prompt (1–4000 characters). Only successful exchanges are saved.
- GET /api/ai/conversations lists chats. GET or DELETE /api/ai/conversations/:id reads or removes one transcript.
- All chats and plans are shared by users of this server. UUIDs identify chats and provide no authentication. Old in-memory chats cannot be recovered.
- The assistant receives up to six recent complete turns (24,000 history characters) and an optional current plan snapshot (up to 60,000 characters including goal and tasks). Start another chat after 100 turns or to change plans.
- The browser stores the active ID. Reopen Assistant after refresh to restore the transcript.

## Check locally
Run node --test from server for memory tests. For the optional HTTP test set TEST_MONGO_URI to a local test MongoDB instance. The test creates and drops a unique test database and stubs Gemini.

For a live check, create a goal and generate a plan. Select it in Assistant and ask about the deadline. Start a general chat and check isolation. Restart Express, open Assistant and switch back to the first conversation. Delete it and verify the second remains.
