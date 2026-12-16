import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { TavilySearch } from "@langchain/tavily";
import { createAgent } from "langchain";
import { tool } from "@langchain/core/tools";
import { z } from "zod";
import { INSTRUCTIONS } from "./profile.js";

let agent;
function build() {
  for (const k of ["GEMINI_API_KEY", "TAVILY_API_KEY"]) if (!process.env[k]) throw new Error(`Missing ${k}`);
  const llm = new ChatGoogle({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    apiKey: process.env.GEMINI_API_KEY,
    temperature: 0.2,
    maxOutputTokens: 4000,
  });
  const tavily = new TavilySearch({ maxResults: 5, topic: "general", searchDepth: "basic" });
  // Thin wrapper: a search outage becomes a tool result the model must disclose.
  const search = tool(
    async ({ query }) => {
      console.log("[tool] web_search:", query);
      try {
        return await tavily.invoke({ query });
      } catch {
        return "SEARCH_FAILED: the search service is unavailable. Tell the user you have no live evidence.";
      }
    },
    {
      name: "web_search",
      description: "Search the web for current job postings and skill requirements for a role and location.",
      schema: z.object({ query: z.string().describe("Search query") }),
    },
  );
  return createAgent({ model: llm, tools: [search], systemPrompt: INSTRUCTIONS });
}

export async function runAgent(userMessage) {
  agent ??= build();
  return (await agent.invoke({ messages: [{ role: "user", content: userMessage }] })).messages;
}
