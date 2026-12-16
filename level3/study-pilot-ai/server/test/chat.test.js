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
test("HTTP chat persistence, isolation, plan context, failure and deletion", { skip: !uri }, async t => {
  process.env.GEMINI_API_KEY = "test";
  const { default: express } = await import("express");
  const { default: mongoose } = await import("mongoose");
  const { default: router } = await import("../routes/ai.js");
  const { llm } = await import("../services/llm.service.js");
  const { default: StudyPlan } = await import("../models/StudyPlan.js");
  const options = { dbName: "chat_test_" + randomUUID().replaceAll("-", "") };
  await mongoose.connect(uri, options);
  const app = express();
  app.use(express.json(), router);
  const server = app.listen(0, "127.0.0.1");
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
  const plan = await StudyPlan.create({ title: "React practice", goalId: new mongoose.Types.ObjectId() });
  async function request(path, body, status = 200, method = body ? "POST" : "GET") {
    const res = await fetch("http://127.0.0.1:" + server.address().port + path, {
      method, headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    });
    assert.equal(res.status, status);
    if (status !== 204) return res.json();
  }
  const a = await request("/conversations", { planId: plan.id }, 201);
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
  await request("/conversations/" + a._id, undefined, 204, "DELETE");
  await request("/conversations/" + a._id, undefined, 404);
  assert.deepEqual((await request("/conversations")).map(row => row._id), [b._id]);
});
