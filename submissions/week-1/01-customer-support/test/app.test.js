import test from "node:test";
import assert from "node:assert/strict";
import { createApp } from "../src/app.js";

async function call(generate, body) {
  const server = createApp(generate).listen(0);
  try {
    const r = await fetch(`http://127.0.0.1:${server.address().port}/support/reply`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: typeof body === "string" ? body : JSON.stringify(body),
    });
    return { status: r.status, json: await r.json() };
  } finally {
    server.close();
  }
}
const ok = { customerName: "Rahul", complaint: "My product arrived damaged.", tone: "professional" };

test("valid request returns only the response field", async () => {
  const r = await call(async () => " Dear Rahul ", ok);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { response: "Dear Rahul" });
});

test("prompt contains policy, tone and complaint as data", async () => {
  let seen;
  await call(async (p) => ((seen = p), "x"), { ...ok, tone: "Friendly" });
  assert.match(seen.system, /seven days of delivery/);
  assert.match(seen.user, /TONE: friendly/);
  assert.match(seen.user, /damaged/);
});

test("empty complaint -> 400 and model never called", async () => {
  let called = false;
  const r = await call(async () => ((called = true), "x"), { ...ok, complaint: "  " });
  assert.equal(r.status, 400);
  assert.equal(called, false);
});

test("unsupported tone -> 400", async () => {
  assert.equal((await call(async () => "x", { ...ok, tone: "angry" })).status, 400);
});

test("non-string field -> 400", async () => {
  assert.equal((await call(async () => "x", { ...ok, customerName: 5 })).status, 400);
});

test("malformed JSON -> 400", async () => {
  assert.equal((await call(async () => "x", "{bad")).status, 400);
});

test("model failure -> generic 502", async () => {
  const r = await call(async () => { throw new Error("secret detail"); }, ok);
  assert.equal(r.status, 502);
  assert.doesNotMatch(JSON.stringify(r.json), /secret/);
});

test("empty model text -> 502", async () => {
  assert.equal((await call(async () => "  ", ok)).status, 502);
});
