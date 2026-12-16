import test from "node:test";
import assert from "node:assert/strict";
import { expenses, monthlyBudget } from "../src/data.js";
import { totalExpenses, categoryExpenses, expenseBreakdown, budgetStatus } from "../src/calc.js";
import { tools } from "../src/tools.js";

test("reference totals", () => {
  assert.equal(totalExpenses(expenses), 13500);
  assert.equal(categoryExpenses(expenses, "food").total, 2200);
  assert.equal(categoryExpenses(expenses, "Travel").total, 1800);
  assert.equal(categoryExpenses(expenses, "shopping").total, 5500);
  assert.equal(categoryExpenses(expenses, "entertainment").total, 2200);
  assert.equal(categoryExpenses(expenses, "utilities").total, 1800);
});
test("breakdown sums amounts (not counts) and finds highest", () => {
  const b = expenseBreakdown(expenses);
  assert.equal(b.highestCategory, "shopping");
  assert.equal(b.breakdown.length, 5);
  assert.equal(b.total, 13500);
});
test("budget remaining 6500", () => assert.equal(budgetStatus(expenses, monthlyBudget).remaining, 6500));
test("extra INR 8000 exceeds budget by 1500", () => {
  const s = budgetStatus(expenses, monthlyBudget, 8000);
  assert.equal(s.exceedsBudgetBy, 1500);
  assert.equal(s.fitsInBudget, false);
});
test("unknown category -> not found; empty data safe", () => {
  assert.equal(categoryExpenses(expenses, "rent").found, false);
  assert.equal(totalExpenses([]), 0);
  assert.equal(expenseBreakdown([]).highestCategory, null);
});
test("functions do not mutate the input", () => {
  const copy = JSON.stringify(expenses);
  expenseBreakdown(expenses); budgetStatus(expenses, 1, 5);
  assert.equal(JSON.stringify(expenses), copy);
});
test("four tools registered; tool invoke validates input", async () => {
  assert.deepEqual(tools.map((t) => t.name).sort(), ["get_budget_status", "get_category_expenses", "get_expense_breakdown", "get_total_expenses"]);
  const [total, cat, , budget] = tools;
  assert.equal(JSON.parse(await total.invoke({})).total, 13500);
  assert.equal(JSON.parse(await cat.invoke({ category: "rent" })).found, false);
  await assert.rejects(() => cat.invoke({ category: 5 }));
  await assert.rejects(() => budget.invoke({ proposedAmount: -1 }));
  assert.equal(JSON.parse(await budget.invoke({ proposedAmount: 8000 })).exceedsBudgetBy, 1500);
});
