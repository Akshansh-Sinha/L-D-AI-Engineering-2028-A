import "dotenv/config";
import { GoogleGenAI } from "@google/genai";

let client; // created once, reused for every request
export async function generateReply({ system, user }) {
  if (!process.env.GEMINI_API_KEY) throw new Error("Missing GEMINI_API_KEY");
  client ??= new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  const response = await client.models.generateContent({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    contents: user,
    config: { systemInstruction: system, temperature: 0.3 },
  });
  return response.text;
}
