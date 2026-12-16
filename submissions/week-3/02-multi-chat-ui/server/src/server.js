import "dotenv/config";
import { ChatGoogle } from "@langchain/google";
import { createApp } from "./app.js";
import { createMapMemory } from "./memory/mapMemory.js";

if (!process.env.GEMINI_API_KEY) throw new Error("Missing GEMINI_API_KEY");
const llm = new ChatGoogle({
  model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  apiKey: process.env.GEMINI_API_KEY,
  temperature: 0.3,
  maxOutputTokens: 1500,
});
const port = process.env.PORT || 8301;
createApp(llm, createMapMemory()).listen(port, () => console.log("Tutor API on", port));
