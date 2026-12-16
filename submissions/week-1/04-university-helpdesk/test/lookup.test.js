import test from "node:test";
import assert from "node:assert/strict";
import { getUniversityInformation } from "../src/lookup.js";
import { universityTool } from "../src/tools.js";

test("exact, case and whitespace-insensitive match", () => {
  assert.equal(getUniversityInformation("  LIBRARY ").information, "The library is open from 8 AM to 10 PM.");
});
test("paraphrase 'exams' finds examination", () => {
  assert.equal(getUniversityInformation("exams").topic, "examination");
  assert.equal(getUniversityInformation("fee").topic, "fees");
});
test("unknown topic -> not found, never invents", () => {
  const r = getUniversityInformation("hostel wifi password");
  assert.equal(r.found, false);
  assert.ok(r.availableTopics.includes("fees"));
});
test("tool.invoke works with valid input", async () => {
  const out = JSON.parse(await universityTool.invoke({ topic: "fees" }));
  assert.match(out.information, /December 5/);
});
test("tool.invoke rejects invalid argument type (Zod)", async () => {
  await assert.rejects(() => universityTool.invoke({ topic: 42 }));
});
test("tool.invoke on unknown topic returns not-found", async () => {
  assert.equal(JSON.parse(await universityTool.invoke({ topic: "parking" })).found, false);
});
