import "dotenv/config";
import mongoose from "mongoose";
import { ChatGoogle } from "@langchain/google";
import { createApp } from "./app.js";

if (!process.env.GEMINI_API_KEY) throw new Error("Missing GEMINI_API_KEY");
if (!process.env.MONGO_URI) throw new Error("Missing MONGO_URI");
const llm = new ChatGoogle({
  model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  apiKey: process.env.GEMINI_API_KEY,
  temperature: 0.3,
  maxOutputTokens: 2000,
});
await mongoose.connect(process.env.MONGO_URI);
const port = process.env.PORT || 8201;
createApp(llm, { origin: process.env.CLIENT_ORIGIN }).listen(port, () => console.log("Interview workspace API on", port));
