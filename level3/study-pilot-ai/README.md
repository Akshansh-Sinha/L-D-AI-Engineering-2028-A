# StudyPilot AI

A multi-user classroom MERN study planner. React + Vite, Express, Mongoose and MongoDB Atlas. Gemini via LangChain powers plan generation and chat.

## Class 5 lab

[Turn a study plan into a checklist](./StudyPilot_Checklist_Lab.md) · 120 minutes. Build an AI-generated checklist that students can review, edit and save.

## Run locally (Node 20+)
1. In MongoDB Atlas, create a cluster and database user, allow your current IP, and copy the driver connection URI.
2. In server, copy .env.example to .env and set GEMINI_API_KEY and configure MONGO_URI with your actual credentials and database name. Generate a private JWT_SECRET once with the command below. Paste its output into server/.env as JWT_SECRET and keep it stable across restarts.

   ```sh
   node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
   ```

3. Terminal 1: cd server, npm install, npm run dev.
4. Terminal 2: cd client, npm install, npm run dev.
5. Open http://localhost:5173. Vite proxies /api to port 8001. If you change ports, update the proxy and CLIENT_ORIGIN.

Never commit .env. Open the app and choose Create account. Registration signs you in immediately. Email verification and password reset are outside this classroom demo.

## Accounts and access
- Use an email and a password of at least 8 characters and at most 72 UTF-8 bytes. bcryptjs hashes new passwords at cost 12. Existing scrypt accounts upgrade on successful sign-in unless their password exceeds the bcrypt byte limit. Longer passwords continue to use scrypt without truncation.
- POST /api/auth/signup or /api/auth/login with email and password. GET /api/auth/me restores the account. POST /api/auth/logout revokes the current session.
- jsonwebtoken signs a seven-day HS256 JWT containing a user ID and unique token ID. cookie-parser reads the HttpOnly cookie. The server checks the signature, issuer, audience, expiry and MongoDB session digest before loading the account. Logout deletes that digest, revoking the JWT immediately.
- Upgrading from the previous version requires npm ci in server, JWT_SECRET and a fresh sign-in. Rotating the secret invalidates existing JWTs.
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
POST /api/plans/preview with goalId returns `{ goalId, days, availableHours, goalVersion, generatedPlan }` and writes nothing. POST /api/plans/confirm with `{ goalId, goalVersion, generatedPlan }` saves the student-approved draft (`source: "ai"`, no model call). Errors: 400 malformed/past/over-30-day, 404 unknown goal, 409 goal edited since preview, 502 model failure or empty text, 500 database.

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
