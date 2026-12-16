import test from "node:test";
import assert from "node:assert/strict";
import { validId, validPrompt } from "../src/prompt.js";
import { buildMessages } from "../src/messages.js";

test("validation rules (no database needed)", () => {
  assert.ok(validId("chat-1") && validId("x".repeat(100)));
  for (const b of ["", "a b", "x".repeat(101), null]) assert.equal(validId(b), false);
  assert.equal(validPrompt(" "), false);
});
test("context order: system, history, current prompt once", () => {
  const m = buildMessages([{ role: "user", content: "a" }, { role: "assistant", content: "b" }], "c");
  assert.deepEqual(m.map((x) => x.role), ["system", "user", "assistant", "user"]);
  assert.equal(m.at(-1).content, "c");
});
