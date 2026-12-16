import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { getHistory, validId, validPrompt, reply } from "../services/memory.service.js";

test("validate IDs and prompts before lookup", () => {
  assert.ok(validId(randomUUID()));
  for (const value of [undefined, "", " ", {}, "x".repeat(4001)]) {
    assert.equal(validId(value), false);
    assert.equal(validPrompt(value), false);
  }
});

test("limit history by complete turns and character count", () => {
  const rows = Array.from({ length: 16 }, (_, i) => ({
    role: i % 2 ? "assistant" : "user", content: String(i),
  }));
  assert.deepEqual(getHistory(rows), rows.slice(4));
  rows[13].content = "x".repeat(24000);
  assert.deepEqual(getHistory(rows), rows.slice(14));
});

test("empty model responses leave no partial turn", async () => {
  const thread = { messages: [] };
  await assert.rejects(reply(thread, "hi", null, "system", { invoke: async () => ({ text: " " }) }));
  assert.deepEqual(thread.messages, []);
});

const uri = process.env.TEST_MONGO_URI;
test("HTTP authentication, account boundaries, chat persistence, isolation, plan context, failure and deletion", { skip: !uri }, async t => {
  process.env.JWT_SECRET = randomUUID();
  const { default: cookieParser } = await import("cookie-parser");
  const { default: jwt } = await import("jsonwebtoken");
  const { User, Session } = await import("../models/User.js");
  const { scryptSync } = await import("node:crypto");
  process.env.GEMINI_API_KEY = "test";
  const { default: express } = await import("express");
  const { default: mongoose } = await import("mongoose");
  const { default: router } = await import("../routes/ai.js");
  const { llm } = await import("../services/llm.service.js");

  const options = { dbName: "chat_test_" + randomUUID().replaceAll("-", "") };
  await mongoose.connect(uri, options);
  const app = express();
  const { default: auth, apiGuard, requireUser } = await import("../routes/auth.js");
  const { default: goals } = await import("../routes/goals.js");
  const { default: plans } = await import("../routes/plans.js");
  app.use(express.json(), cookieParser(), apiGuard);
  app.use("/auth", auth);
  app.use(requireUser);
  app.use("/goals", goals);
  app.use("/plans", plans);
  app.use(router);
  const server = app.listen(0, "127.0.0.1");
  await new Promise(resolve => server.once("listening", resolve));
  t.after(async () => {
    server.close();
    if (mongoose.connection.name === options.dbName) await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  let input;
  t.mock.method(llm, "invoke", async messages => {
    input = messages;
    if (messages.at(-1).content === "fail") throw new Error("offline");
    return { text: "answer" };
  });
  let cookie = "";
  async function request(path, body, status = 200, method = body ? "POST" : "GET") {
    const res = await fetch("http://127.0.0.1:" + server.address().port + path, {
      method, headers: { "Content-Type": "application/json", "X-StudyPilot": "1", Cookie: cookie }, body: JSON.stringify(body),
    });
    assert.equal(res.status, status);
    if (res.headers.has("set-cookie")) {
      const header = res.headers.get("set-cookie");
      assert.match(header, /HttpOnly/);
      assert.match(header, /SameSite=Lax/);
      assert.match(header, /Path=\/api/);
      cookie = header.split(";")[0];
    }
    if (status !== 204) return res.json();
  }
  const alice = { email: "Alice@example.com", password: "classroom-test" };
  await request("/goals", undefined, 401);
  await request("/auth/signup", { ...alice, password: "short" }, 400);
  await request("/auth/signup", { ...alice, password: "é".repeat(37) }, 400);
  const account = await request("/auth/signup", alice, 201);
  assert.deepEqual(Object.keys(account).sort(), ["email", "id"]);
  assert.equal((await request("/auth/me")).email, "alice@example.com");
  const original = cookie;
  const token = cookie.split("=")[1];
  const claims = jwt.verify(token, process.env.JWT_SECRET, {
    algorithms: ["HS256"], issuer: "studypilot-api", audience: "studypilot-web",
  });
  assert.equal(claims.sub, account.id);
  assert.equal(claims.exp - claims.iat, 604800);
  assert.match((await User.findById(account.id).select("+passwordHash")).passwordHash, /^\$2[ab]\$12\$/);
  cookie = original + "invalid";
  await request("/auth/me", undefined, 401);
  cookie = original;
  await request("/auth/signup", alice, 409);
  const goal = await request("/goals", {
    subject: "React", topics: ["Hooks"], proficiency: "Beginner",
    deadline: new Date(Date.now() + 86400000), hoursPerDay: 2,
  }, 201);
  const plan = await request("/plans", { title: "React practice", goalId: goal._id }, 201);
  const a = await request("/conversations", { planId: plan._id }, 201);
  const b = await request("/conversations", {}, 201);
  await request("/chat", { prompt: "hi" }, 400);
  await request("/chat", { conversationId: a._id, prompt: "first" });
  assert.match(input.at(-1).content, /React practice/);
  await mongoose.disconnect();
  await mongoose.connect(uri, options);
  await request("/chat", { conversationId: a._id, prompt: "second" });
  assert.deepEqual(input.map(m => m.role), ["system", "user", "assistant", "user"]);
  await request("/chat", { conversationId: b._id, prompt: "other" });
  assert.equal(input.length, 2);
  assert.equal(input[1].content, "other");
  await request("/chat", { conversationId: b._id, prompt: "fail" }, 502);
  assert.equal((await request("/conversations/" + b._id)).messages.length, 2);
  const oldCookie = cookie;
  await request("/auth/logout", {}, 204);
  cookie = oldCookie;
  await request("/auth/me", undefined, 401);
  await request("/auth/login", { ...alice, password: "wrong-password" }, 401);
  await request("/auth/signup", { ...alice, email: "bob@example.com" }, 201);
  for (const path of ["/goals", "/plans", "/conversations"]) assert.deepEqual(await request(path), []);
  await request("/goals/" + goal._id, { subject: "Changed" }, 404, "PATCH");
  await request("/goals/" + goal._id, undefined, 404, "DELETE");
  await request("/plans/" + plan._id, undefined, 404);
  await request("/plans/" + plan._id, { title: "Changed" }, 404, "PATCH");
  await request("/plans/" + plan._id, undefined, 404, "DELETE");
  await request("/plans", { goalId: goal._id, title: "Other" }, 404);
  await request("/plans/generate", { goalId: goal._id }, 404);
  await request("/conversations", { planId: plan._id }, 404);
  await request("/conversations/" + a._id, undefined, 404);
  await request("/conversations/" + a._id, undefined, 404, "DELETE");
  await request("/chat", { conversationId: a._id, prompt: "hello" }, 404);
  await request("/auth/login", alice);
  assert.equal((await request("/goals"))[0].subject, "React");
  await request("/conversations/" + a._id, undefined, 204, "DELETE");
  await request("/conversations/" + a._id, undefined, 404);
  assert.deepEqual((await request("/conversations")).map(row => row._id), [b._id]);
  await Session.updateMany({ user: account.id }, { expiresAt: new Date(0) });
  await request("/auth/me", undefined, 401);

  for (const password of ["legacy-test", "x".repeat(80)]) {
    const email = "legacy" + password.length + "@example.com";
    const salt = randomUUID();
    const passwordHash = scryptSync(password, salt, 64, {
      N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024,
    }).toString("hex");
    await User.create({ email, salt, passwordHash });
    await request("/auth/login", { email, password });
    const stored = await User.findOne({ email }).select("+salt +passwordHash");
    if (password.length > 72) {
      assert.equal(stored.passwordHash, passwordHash);
      await request("/auth/login", { email, password: password.slice(0, 72) }, 401);
    } else {
      assert.equal(stored.salt, undefined);
      assert.match(stored.passwordHash, /^\$2/);
      await request("/auth/login", { email, password });
    }
  }
});
