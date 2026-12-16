# StudyPilot AI

A multi-user classroom MERN study planner. React + Vite, Express, Mongoose and MongoDB Atlas. Gemini via LangChain powers plan generation and chat.

## Run locally (Node 20+)
1. In MongoDB Atlas, create a cluster and database user, allow your current IP, and copy the driver connection URI.
2. In server, copy .env.example to .env and set GEMINI_API_KEY and configure MONGO_URI with your actual credentials and database name.
3. Terminal 1: cd server, npm install, npm run dev.
4. Terminal 2: cd client, npm install, npm run dev.
5. Open http://localhost:5173. Vite proxies /api to port 8001. If you change ports, update the proxy and CLIENT_ORIGIN.

Never commit .env. Open the app and choose Create account. Registration signs you in immediately. Email verification and password reset are outside this classroom demo.

## Accounts and access
- Use an email and an 8–128 character password. Passwords are salted and hashed with Node scrypt.
- POST /api/auth/signup or /api/auth/login with email and password. GET /api/auth/me restores the account. POST /api/auth/logout revokes the current session.
- MongoDB stores a digest of each session token. The browser holds the token in an HttpOnly cookie for up to seven days. No additional secret or dependency is required.
- For Postman, enable cookies and include X-StudyPilot: 1 on all writes. Use the same hostname throughout. Browser requests must use the configured CLIENT_ORIGIN. For production use HTTPS, NODE_ENV=production and a same-origin API proxy.
- Each signed-in account sees only its own goals, plans and conversations. Existing records without an owner remain in MongoDB and are hidden. Do not assign them to a new user without verifying ownership.
- The classroom login throttle is per process, IP and email. Configure infrastructure-level limits before public deployment.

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
- Chat IDs are checked against the signed-in owner on every request.
- The assistant receives up to six recent complete turns (24,000 history characters) and an optional current plan snapshot (up to 60,000 characters including goal and tasks). Start another chat after 100 turns or to change plans.
- The browser stores the active ID. Reopen Assistant after refresh to restore the transcript.

## Check locally
Run node --test from server for memory tests. For the optional HTTP test set TEST_MONGO_URI to a local test MongoDB instance. The test creates and drops a unique test database and stubs Gemini.

For a live check, create a goal and generate a plan. Select it in Assistant and ask about the deadline. Start a general chat and check isolation. Restart Express, open Assistant and switch back to the first conversation. Delete it and verify the second remains.
