import test from "node:test";
import assert from "node:assert/strict";
import { inclusiveDays, planWindow, validObjectId } from "../services/planWindow.js";

const now = new Date("2026-12-16T22:30:00Z");
const plusDays = (n) => new Date(Date.UTC(2026, 11, 16 + n, 1));

test("deadline four days out -> 5 inclusive days and 7.5 hours at 1.5h/day", () => {
  assert.deepEqual(planWindow({ deadline: plusDays(4), hoursPerDay: 1.5 }, now), { days: 5, availableHours: 7.5 });
});
test("deadline today -> one-day plan, regardless of time of day", () => {
  assert.equal(planWindow({ deadline: plusDays(0), hoursPerDay: 2 }, now).days, 1);
});
test("past deadline rejected", () => assert.ok(planWindow({ deadline: plusDays(-1), hoursPerDay: 2 }, now).error));
test("30 days accepted, 31 rejected", () => {
  assert.equal(inclusiveDays(plusDays(29), now), 30);
  assert.ok(planWindow({ deadline: plusDays(29), hoursPerDay: 1 }, now).days);
  assert.ok(planWindow({ deadline: plusDays(30), hoursPerDay: 1 }, now).error);
});
test("object id validation", () => {
  assert.ok(validObjectId("a".repeat(24)));
  for (const v of ["x", "", 5, null, "g".repeat(24)]) assert.equal(validObjectId(v), false);
});
