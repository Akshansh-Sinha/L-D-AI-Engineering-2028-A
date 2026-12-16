import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

async function call(runAgent, body) {
  const server = createApp(runAgent).listen(0);
  try {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/helpdesk/chat`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { status: r.status, json: await r.json() };
  } finally {
    server.close();
  }
}
const ai = (t, tool_calls = []) => ({ type: "ai", text: t, content: t, tool_calls });

test("returns only the final AI text", async () => {
  const msgs = [{ type: "human", content: "q" }, ai("", [{ name: "get_university_information" }]), { type: "tool", content: "{}" }, ai("Below 75%.")];
  assert.deepEqual(await call(async () => msgs, { prompt: "70%?" }), { status: 200, json: { response: "Below 75%." } });
});
test("blank/missing prompt -> 400, agent not called", async () => {
  let called = false;
  const run = async () => ((called = true), [ai("x")]);
  assert.equal((await call(run, { prompt: " " })).status, 400);
  assert.equal((await call(run, {})).status, 400);
  assert.equal(called, false);
});
test("agent failure / empty -> 502", async () => {
  assert.equal((await call(async () => { throw new Error("x"); }, { prompt: "hi" })).status, 502);
  assert.equal((await call(async () => [ai("")], { prompt: "hi" })).status, 502);
});
