// Deterministic business logic. Never mutates its input; the LLM does no arithmetic.
export const totalExpenses = (rows) => rows.reduce((s, e) => s + e.amount, 0);

export function categoryExpenses(rows, category) {
  const c = String(category).trim().toLowerCase();
  const matches = rows.filter((e) => e.category === c);
  if (matches.length === 0) return { found: false, category: c, message: `No expenses recorded for category "${c}".` };
  return { found: true, category: c, total: totalExpenses(matches), count: matches.length };
}

export function expenseBreakdown(rows) {
  const by = {};
  for (const e of rows) by[e.category] = (by[e.category] ?? 0) + e.amount;
  const sorted = Object.entries(by).sort((a, b) => b[1] - a[1]).map(([category, total]) => ({ category, total }));
  return { breakdown: sorted, highestCategory: sorted[0]?.category ?? null, total: totalExpenses(rows) };
}

export function budgetStatus(rows, budget, proposedAmount) {
  const total = totalExpenses(rows);
  const out = { currency: "INR", budget, totalSpent: total, remaining: budget - total, overBudget: total > budget };
  if (proposedAmount !== undefined) {
    const after = total + proposedAmount;
    out.proposedAmount = proposedAmount;
    out.remainingAfterProposed = budget - after;
    out.exceedsBudgetBy = Math.max(0, after - budget);
    out.fitsInBudget = after <= budget;
  }
  return out;
}
