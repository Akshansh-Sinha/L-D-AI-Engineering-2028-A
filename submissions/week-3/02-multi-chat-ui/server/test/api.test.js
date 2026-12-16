import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";
import { createMapMemory } from "../src/memory/mapMemory.js";

async function setup(behaviour = async () => ({ text: "ok" })) {
  const inputs = [];
  const llm = { invoke: async (m) => (inputs.push(m), behaviour(m)) };
  const memory = createMapMemory();
  const server = createApp(llm, memory).listen(0, "127.0.0.1");
  await new Promise((r) => server.once("listening", r));
  const call = async (path, body, method = body ? "POST" : "GET") => {
    const r = await fetch(`http://127.0.0.1:${server.address().port}${path}`, { method, headers: { "Content-Type": "application/json" }, body: body && JSON.stringify(body) });
    return { status: r.status, json: r.status === 204 ? null : await r.json() };
  };
  return { inputs, memory, call, close: () => server.close() };
}
const chat = (call, id, prompt) => call("/api/tutor/chat", { conversationId: id, prompt });

test("follow-up includes earlier turns in order, prompt exactly once, system separate", async () => {
  const s = await setup(async (m) => ({ text: "answer " + m.length }));
  await chat(s.call, "chat-1", "I am a beginner learning closures.");
  await chat(s.call, "chat-1", "Explain the previous example again");
  const second = s.inputs[1];
  assert.deepEqual(second.map((m) => m.role), ["system", "user", "assistant", "user"]);
  assert.equal(second.filter((m) => m.content === "Explain the previous example again").length, 1);
  assert.equal(second[2].content, "answer 2");
  s.close();
});
test("two conversation IDs stay isolated; clearing A leaves B", async () => {
  const s = await setup();
  await chat(s.call, "A", "My preferred language is JavaScript");
  await chat(s.call, "B", "My preferred language is Python");
  await chat(s.call, "B", "Which language?");
  assert.ok(!JSON.stringify(s.inputs[2]).includes("JavaScript"));
  assert.equal((await s.call("/api/tutor/conversations/A", undefined, "DELETE")).status, 204);
  await chat(s.call, "A", "Which language?");
  assert.equal(s.inputs.at(-1).length, 2); // system + current only
  await chat(s.call, "B", "again");
  assert.equal(s.inputs.at(-1).length, 6); // B untouched: system + 2 turns + current
  s.close();
});
test("invalid input -> 400 and the model is never called", async () => {
  const s = await setup();
  for (const body of [{ prompt: "hi" }, { conversationId: "a b", prompt: "hi" }, { conversationId: "x", prompt: "  " }, { conversationId: "x" }]) {
    assert.equal((await s.call("/api/tutor/chat", body)).status, 400);
  }
  assert.equal(s.inputs.length, 0);
  s.close();
});
test("provider failure -> 502 and history is unchanged", async () => {
  let fail = false;
  const s = await setup(async () => { if (fail) throw new Error("down"); return { text: "fine" }; });
  await chat(s.call, "c", "one");
  fail = true;
  assert.equal((await chat(s.call, "c", "two")).status, 502);
  assert.equal(s.memory.get("c").length, 2);
  fail = false;
  await chat(s.call, "c", "three");
  assert.ok(!s.inputs.at(-1).some((m) => m.content === "two"));
  s.close();
});
test("empty model text -> 502, nothing stored", async () => {
  const s = await setup(async () => ({ text: "  " }));
  assert.equal((await chat(s.call, "c", "hi")).status, 502);
  assert.equal(s.memory.has("c"), false);
  s.close();
});
test("restart (new memory instance) forgets everything", async () => {
  const a = await setup(); await chat(a.call, "c", "remember me"); a.close();
  const b = await setup(); await chat(b.call, "c", "hello"); assert.equal(b.inputs[0].length, 2); b.close();
});
