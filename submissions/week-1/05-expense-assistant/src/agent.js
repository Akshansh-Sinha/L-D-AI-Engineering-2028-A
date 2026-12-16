import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { createAgent } from "langchain";
import { tools } from "./tools.js";

const SYSTEM = `You are a budgeting assistant. All amounts are INR for one simulated month.
- Every number you state must come from a tool result. Never do arithmetic yourself; use get_budget_status with proposedAmount for "can I spend X more".
- Combined questions may need several tool calls; make them all.
- If a category has no records, say so; do not guess.
- Clearly separate facts (from tools) from suggestions. Suggestions must reference the actual breakdown, and must not promise savings you cannot compute.
- Reply in plain natural language.`;

let agent;
export async function runAgent(prompt) {
  if (!process.env.GEMINI_API_KEY) throw new Error("Missing GEMINI_API_KEY");
  agent ??= createAgent({
    model: new ChatGoogle({
      model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
      apiKey: process.env.GEMINI_API_KEY,
      temperature: 0.1,
      maxOutputTokens: 1500,
    }),
    tools,
    systemPrompt: SYSTEM,
  });
  return (await agent.invoke({ messages: [{ role: "user", content: prompt }] })).messages;
}
