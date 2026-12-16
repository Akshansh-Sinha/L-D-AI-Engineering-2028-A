import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { createAgent } from "langchain";
import { universityTool } from "./tools.js";

const SYSTEM = `You are a university helpdesk assistant.
Every university-specific claim (deadlines, hours, thresholds, penalties, eligibility) MUST come from the get_university_information tool; call it once per relevant topic, including several times for multi-topic questions.
Topics that exist: attendance, examination, fees, library, assignments, scholarship.
If the tool returns not found, say the information is unavailable and suggest contacting the university office. Never invent policies, consequences or guarantees (e.g. eligibility to apply is not a guarantee of a scholarship).
Apply simple reasoning to the retrieved facts (e.g. 70% < 75%, 9 PM is within 8 AM-10 PM) but add nothing else.`;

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
    tools: [universityTool],
    systemPrompt: SYSTEM,
  });
  return (await agent.invoke({ messages: [{ role: "user", content: prompt }] })).messages;
}
