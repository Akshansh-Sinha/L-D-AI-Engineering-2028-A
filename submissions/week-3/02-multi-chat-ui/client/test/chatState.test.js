import test from "node:test";
import assert from "node:assert/strict";
import { reducer, initState } from "../src/chatState.js";

const A = "11111111-1111-4111-8111-111111111111";
const B = "22222222-2222-4222-8222-222222222222";

test("new chat gets its own id and an empty transcript", () => {
  let s = initState(A);
  s = reducer(s, { type: "send", id: A, prompt: "hello" });
  s = reducer(s, { type: "reply", id: A, response: "hi" });
  s = reducer(s, { type: "new", id: B });
  assert.equal(s.activeId, B);
  assert.deepEqual(s.chats[B].messages, []);
  assert.equal(s.chats[A].messages.length, 2);
  assert.deepEqual(s.order, [B, A]);
});
test("switching back restores the right transcript", () => {
  let s = initState(A);
  s = reducer(s, { type: "send", id: A, prompt: "about A" });
  s = reducer(s, { type: "reply", id: A, response: "ra" });
  s = reducer(s, { type: "new", id: B });
  s = reducer(s, { type: "select", id: A });
  assert.equal(s.chats[s.activeId].messages[0].content, "about A");
});
test("title comes from the first message and does not change", () => {
  let s = initState(A);
  s = reducer(s, { type: "send", id: A, prompt: "x".repeat(60) });
  s = reducer(s, { type: "reply", id: A, response: "r" });
  s = reducer(s, { type: "send", id: A, prompt: "second" });
  assert.equal(s.chats[A].title, "x".repeat(40));
});
test("switching and new chat are blocked while a request is pending", () => {
  let s = initState(A);
  s = reducer(initState(A), { type: "new", id: B });
  s = reducer(s, { type: "send", id: B, prompt: "q" });
  assert.equal(s.pending, B);
  assert.equal(reducer(s, { type: "select", id: A }).activeId, B);
  assert.equal(reducer(s, { type: "new", id: "zzz" }), s);
  assert.equal(reducer(s, { type: "send", id: B, prompt: "again" }), s);
});
test("a late reply is routed to its originating chat even if another is active", () => {
  let s = initState(A);
  s = reducer(s, { type: "send", id: A, prompt: "q" });
  s = { ...s, activeId: "other" }; // simulate being on another chat when the reply lands
  s = reducer(s, { type: "reply", id: A, response: "late" });
  assert.equal(s.chats[A].messages.at(-1).content, "late");
  assert.equal(s.pending, null);
});
test("failure appends an error entry, not an assistant message", () => {
  let s = reducer(initState(A), { type: "send", id: A, prompt: "q" });
  s = reducer(s, { type: "fail", id: A, message: "The tutor is unavailable." });
  assert.equal(s.chats[A].messages.at(-1).role, "error");
  assert.ok(!s.chats[A].messages.some((m) => m.role === "assistant"));
  assert.equal(s.pending, null);
});
test("empty/whitespace prompt is ignored", () => {
  const s = initState(A);
  assert.equal(reducer(s, { type: "send", id: A, prompt: "   " }), s);
});
