import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import mongoose from "mongoose";
import { createApp } from "../src/app.js";
import { Conversation, Message } from "../src/models/index.js";

// Needs a disposable MongoDB: TEST_MONGO_URI=mongodb://127.0.0.1:27017 npm test
const uri = process.env.TEST_MONGO_URI;
test("persistent conversation memory", { skip: !uri }, async (t) => {
  const opts = { dbName: "tutor_test_" + randomUUID().replaceAll("-", ""), bufferCommands: false };
  await mongoose.connect(uri, opts);
  await Promise.all([Conversation.init(), Message.init()]);
  let inputs = [], mode = "ok";
  const llm = { invoke: async (m) => { inputs.push(m); if (mode === "fail") throw new Error("down"); return { text: "answer-" + inputs.length }; } };
  let server;
  const start = async () => {
    server = createApp(llm).listen(0, "127.0.0.1");
    await new Promise((r) => server.once("listening", r));
  };
  await start();
  t.after(async () => {
    server.close();
    if (mongoose.connection.readyState !== 1) await mongoose.connect(uri, opts);
    await mongoose.connection.dropDatabase();
    await mongoose.disconnect();
  });
  const call = async (path, body, method = body ? "POST" : "GET") => {
    const r = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    return { status: r.status, json: await r.json() };
  };
  const chat = (id, prompt) => call("/api/tutor/chat", { conversationId: id, prompt });

  // index exists
  const idx = await Message.collection.indexes();
  assert.ok(idx.some((i) => JSON.stringify(i.key) === JSON.stringify({ conversationId: 1, createdAt: 1, _id: 1 })));

  // fresh ID, first turn -> 1 conversation, 2 messages
  assert.equal((await chat("chat-A", "My preferred language is JavaScript")).status, 200);
  assert.equal(await Conversation.countDocuments(), 1);
  assert.equal(await Message.countDocuments({ conversationId: "chat-A" }), 2);
  const first = await Conversation.findById("chat-A").lean();

  // second turn -> same metadata (title kept), 4 messages, history sent in order
  await chat("chat-A", "Which language do I prefer?");
  assert.equal(await Conversation.countDocuments(), 1);
  assert.equal(await Message.countDocuments({ conversationId: "chat-A" }), 4);
  const second = await Conversation.findById("chat-A").lean();
  assert.equal(second.title, "My preferred language is JavaScript");
  assert.equal(+second.createdAt, +first.createdAt);
  assert.ok(second.updatedAt >= first.updatedAt);
  assert.deepEqual(inputs.at(-1).map((m) => m.role), ["system", "user", "assistant", "user"]);
  assert.equal(inputs.at(-1)[1].content, "My preferred language is JavaScript");

  // different ID is isolated
  await chat("chat-B", "My preferred language is Python");
  assert.ok(!JSON.stringify(inputs.at(-1)).includes("JavaScript"));
  assert.equal(inputs.at(-1).length, 2);

  // simulated restart: drop connection and app, reconnect, new app instance -> history still informs reply
  server.close();
  await mongoose.disconnect();
  await mongoose.connect(uri, opts);
  await start();
  await chat("chat-A", "And again?");
  assert.equal(inputs.at(-1).length, 1 + 4 + 1);
  assert.equal(inputs.at(-1)[1].content, "My preferred language is JavaScript");

  // list: latest activity first, titles correct
  const list = (await call("/api/conversations")).json;
  assert.deepEqual(list.map((c) => c.id), ["chat-A", "chat-B"]);
  assert.equal(list[1].title, "My preferred language is Python");
  assert.deepEqual(Object.keys(list[0]).sort(), ["id", "title", "updatedAt"]);

  // read messages: ordered, only role+content; unknown -> 404; bad id -> 400
  const msgs = (await call("/api/conversations/chat-A/messages")).json;
  assert.equal(msgs.conversationId, "chat-A");
  assert.equal(msgs.messages.length, 6);
  assert.deepEqual(msgs.messages.map((m) => m.role), ["user", "assistant", "user", "assistant", "user", "assistant"]);
  assert.deepEqual(Object.keys(msgs.messages[0]).sort(), ["content", "role"]);
  assert.equal((await call("/api/conversations/nope/messages")).status, 404);
  assert.equal((await call("/api/conversations/bad id/messages")).status, 400);

  // GET routes never call the model
  const calls = inputs.length;
  await call("/api/conversations");
  assert.equal(inputs.length, calls);

  // invalid input -> 400, no model call
  assert.equal((await call("/api/tutor/chat", { conversationId: "a b", prompt: "x" })).status, 400);
  assert.equal(inputs.length, calls);

  // provider failure -> 502, nothing written
  mode = "fail";
  const count = await Message.countDocuments();
  assert.equal((await chat("chat-A", "will fail")).status, 502);
  assert.equal((await chat("chat-NEW", "will fail")).status, 502);
  assert.equal(await Message.countDocuments(), count);
  assert.equal(await Conversation.findById("chat-NEW"), null);
  mode = "ok";

  // database unavailable -> controlled 500 (no false success)
  await mongoose.disconnect();
  assert.equal((await chat("chat-A", "db down")).status, 500);
  assert.equal((await call("/api/conversations")).status, 500);
  assert.equal((await call("/api/conversations/chat-A/messages")).status, 500);
});
