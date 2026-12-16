import test from "node:test";
import assert from "node:assert/strict";
import { createMapMemory } from "../src/memory/mapMemory.js";
import { arrayMemory } from "../src/memory/arrayMemory.js";
import { validId, validPrompt } from "../src/prompt.js";

test("Map memory isolates conversations and starts empty for unseen IDs", () => {
  const m = createMapMemory();
  assert.deepEqual(m.get("new"), []);
  m.append("a", "u1", "a1");
  m.append("b", "u2", "a2");
  assert.deepEqual(m.get("a").map((x) => x.content), ["u1", "a1"]);
  assert.deepEqual(m.get("b").map((x) => x.content), ["u2", "a2"]);
});
test("delete clears one conversation only; reuse starts empty", () => {
  const m = createMapMemory();
  m.append("a", "u", "a"); m.append("b", "u", "a");
  m.delete("a");
  assert.deepEqual(m.get("a"), []);
  assert.equal(m.get("b").length, 2);
});
test("get returns copies (callers cannot corrupt memory)", () => {
  const m = createMapMemory();
  m.append("a", "u", "a");
  m.get("a")[0].content = "tampered";
  assert.equal(m.get("a")[0].content, "u");
});
test("the global array demonstrates the shared-history risk", () => {
  arrayMemory.clear();
  arrayMemory.append("A", "secret of A", "ok");
  assert.equal(arrayMemory.get("B").length, 2); // B sees A: why we replaced it
  arrayMemory.clear();
});
test("ID and prompt validation", () => {
  for (const ok of ["chat-1", "A_b-9", "x".repeat(100)]) assert.ok(validId(ok));
  for (const bad of ["", "a b", "../x", "x".repeat(101), 5, null, undefined]) assert.equal(validId(bad), false);
  assert.ok(validPrompt("hi"));
  for (const bad of ["", "   ", "x".repeat(4001), 1]) assert.equal(validPrompt(bad), false);
});
