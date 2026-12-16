import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { expenses, monthlyBudget } from "./data.js";
import { totalExpenses, categoryExpenses, expenseBreakdown, budgetStatus } from "./calc.js";

const log = (name, input) => console.log(`[tool] ${name}`, JSON.stringify(input));
const out = (v) => JSON.stringify(v);

export const tools = [
  tool(async (i) => (log("get_total_expenses", i), out({ currency: "INR", total: totalExpenses(expenses) })), {
    name: "get_total_expenses",
    description: "Total amount spent this month across all categories (INR).",
    schema: z.object({}),
  }),
  tool(async (i) => (log("get_category_expenses", i), out(categoryExpenses(expenses, i.category))), {
    name: "get_category_expenses",
    description: "Total spent in ONE category (e.g. food, travel, shopping, entertainment, utilities). Returns not-found if nothing is recorded.",
    schema: z.object({ category: z.string().describe("Expense category name") }),
  }),
  tool(async (i) => (log("get_expense_breakdown", i), out(expenseBreakdown(expenses))), {
    name: "get_expense_breakdown",
    description: "Spending grouped by category, sorted highest first, with the highest category. Use for 'where am I spending most' and for budgeting suggestions.",
    schema: z.object({}),
  }),
  tool(async (i) => (log("get_budget_status", i), out(budgetStatus(expenses, monthlyBudget, i.proposedAmount))), {
    name: "get_budget_status",
    description:
      "Monthly budget, total spent and remaining balance (INR). Pass proposedAmount when the user asks if they can spend an extra amount; the result then includes exact exceedsBudgetBy / fitsInBudget.",
    schema: z.object({ proposedAmount: z.number().nonnegative().finite().optional().describe("Extra spend to test, in INR") }),
  }),
];
