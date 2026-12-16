// Deterministic calendar maths, kept apart from the model so it can be tested directly.
const DAY = 24 * 60 * 60 * 1000;
export const MAX_PLAN_DAYS = 30;
export const MAX_PLAN_CHARS = 50000;

const startOfUtcDay = (d) => Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate());

/** Inclusive UTC calendar days from `now` to `deadline` (today + deadline day both count). */
export function inclusiveDays(deadline, now = new Date()) {
  return Math.round((startOfUtcDay(new Date(deadline)) - startOfUtcDay(now)) / DAY) + 1;
}

/** Returns { days, availableHours } or { error } (400-class). */
export function planWindow(goal, now = new Date()) {
  const days = inclusiveDays(goal.deadline, now);
  if (days <= 0) return { error: "Study goal deadline has already passed" };
  if (days > MAX_PLAN_DAYS) return { error: `AI plans currently support up to ${MAX_PLAN_DAYS} days` };
  return { days, availableHours: days * goal.hoursPerDay };
}

export const goalVersion = (goal) => goal.updatedAt.toISOString();
export const validObjectId = (v) => typeof v === "string" && /^[a-f0-9]{24}$/i.test(v);
