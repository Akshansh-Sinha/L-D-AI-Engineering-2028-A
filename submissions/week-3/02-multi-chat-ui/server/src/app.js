import express from "express";
import { validId, validPrompt } from "./prompt.js";
import { buildMessages } from "./messages.js";

export function createApp(llm, memory) {
  const app = express();
  app.use(express.json({ limit: "50kb" }));

  app.post("/api/tutor/chat", async (req, res) => {
    const { conversationId, prompt } = req.body ?? {};
    if (!validId(conversationId)) return res.status(400).json({ error: "conversationId must be 1–100 letters, digits, hyphens or underscores" });
    if (!validPrompt(prompt)) return res.status(400).json({ error: "prompt must be 1–4000 characters" });

    // The current prompt is NOT in memory yet, so it appears once in the model input.
    const messages = buildMessages(memory.get(conversationId), prompt);
    let answer;
    try {
      const result = await llm.invoke(messages);
      answer = typeof result?.text === "string" ? result.text.trim() : "";
      if (!answer) throw new Error("empty");
    } catch {
      return res.status(502).json({ error: "The tutor is unavailable. Please try again." }); // history unchanged
    }
    memory.append(conversationId, prompt, answer);
    res.json({ conversationId, response: answer });
  });

  app.delete("/api/tutor/conversations/:id", (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: "Invalid conversation ID" });
    memory.delete(req.params.id);
    res.status(204).end();
  });

  app.use((err, _req, res, _next) => res.status(400).json({ error: "Invalid JSON body" }));
  return app;
}
