import "dotenv/config";
import mongoose from "mongoose";
import { ChatGoogle } from "@langchain/google";
import { createApp } from "./app.js";
import { Conversation, Message } from "./models/index.js";

for (const k of ["GEMINI_API_KEY", "MONGO_URI"]) if (!process.env[k]) throw new Error(`Missing ${k}`);
const llm = new ChatGoogle({
  model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
  apiKey: process.env.GEMINI_API_KEY,
  temperature: 0.3,
  maxOutputTokens: 1500,
});
await mongoose.connect(process.env.MONGO_URI);
await Promise.all([Conversation.init(), Message.init()]); // build indexes
const port = process.env.PORT || 8303;
createApp(llm).listen(port, () => console.log("Persistent tutor API on", port));
