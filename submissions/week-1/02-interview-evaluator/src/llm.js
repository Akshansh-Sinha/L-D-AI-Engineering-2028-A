import "dotenv/config";
import { ChatGoogle } from "@langchain/google";

let llm; // one reusable model client
export function getLlm() {
  if (!process.env.GEMINI_API_KEY) throw new Error("Missing GEMINI_API_KEY");
  llm ??= new ChatGoogle({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    apiKey: process.env.GEMINI_API_KEY,
    temperature: 0.2,
    maxOutputTokens: 1000,
  });
  return llm;
}
// Extract text from the AIMessage (not the whole message object).
export async function evaluate(messages) {
  const msg = await getLlm().invoke(messages);
  return msg.text;
}
