import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

async function call(runAgent, body) {
  const server = createApp(runAgent).listen(0);
  try {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/career/analyze`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: r.status, json: await r.json() };
  } finally {
    server.close();
  }
}
const ok = { targetRole: "Backend Developer", currentSkills: ["Node.js"], experienceLevel: "Fresher", location: "India" };
const ai = (text, tool_calls = []) => ({ type: "ai", text, content: text, tool_calls });
const toolMsg = (content) => ({ type: "tool", content });

test("returns only final text and appends only retrieved URLs", async () => {
  const msgs = [
    { type: "human", content: "x" },
    ai("", [{ name: "web_search" }]),
    toolMsg(JSON.stringify({ results: [{ url: "https://example.com/jobs" }] })),
    ai("Roadmap... see https://invented.example/fake"),
  ];
  const r = await call(async () => msgs, ok);
  assert.equal(r.status, 200);
  assert.match(r.json.response, /^Roadmap/);
  assert.match(r.json.response, /- https:\/\/example.com\/jobs/);
  assert.doesNotMatch(r.json.response, /tool_calls|web_search/);
  assert.doesNotMatch(r.json.response, /NOTE: no live search/);
});

test("no tool call -> response discloses missing evidence", async () => {
  const r = await call(async () => [ai("Guess")], ok);
  assert.match(r.json.response, /^NOTE: no live search was performed/);
});

test("empty currentSkills is allowed", async () => {
  assert.equal((await call(async () => [ai("Plan")], { ...ok, currentSkills: [] })).status, 200);
});

test("missing targetRole -> 400", async () => {
  const { targetRole, ...rest } = ok;
  assert.equal((await call(async () => [ai("x")], rest)).status, 400);
});

test("currentSkills not array of strings -> 400", async () => {
  assert.equal((await call(async () => [ai("x")], { ...ok, currentSkills: "node" })).status, 400);
  assert.equal((await call(async () => [ai("x")], { ...ok, currentSkills: [1] })).status, 400);
});

test("bad weeksAvailable -> 400", async () => {
  assert.equal((await call(async () => [ai("x")], { ...ok, weeksAvailable: 0 })).status, 400);
});

test("agent failure -> 502; empty answer -> 502", async () => {
  assert.equal((await call(async () => { throw new Error("x"); }, ok)).status, 502);
  assert.equal((await call(async () => [ai("")], ok)).status, 502);
});
