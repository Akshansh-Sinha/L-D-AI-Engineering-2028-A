import express from "express";
import { finalText } from "./messages.js";

export function createApp(runAgent) {
  const app = express();
  app.use(express.json());
  app.post("/shopping/chat", async (req, res) => {
    const { prompt } = req.body ?? {};
    if (typeof prompt !== "string" || !prompt.trim()) return res.status(400).json({ error: "prompt must be a non-empty string" });
    try {
      const text = finalText(await runAgent(prompt.trim()));
      if (!text) throw new Error("empty");
      res.json({ response: text });
    } catch {
      res.status(502).json({ error: "The assistant is unavailable. Please try again." });
    }
  });
  app.use((err, _req, res, _next) => res.status(400).json({ error: "Invalid JSON body" }));
  return app;
}
