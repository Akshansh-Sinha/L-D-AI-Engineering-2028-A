import express from "express";
import { validId, validPrompt } from "./prompt.js";
import { buildMessages } from "./messages.js";
import { getHistory, saveTurn, conversationExists, listConversations } from "./history.service.js";

export function createApp(llm) {
  const app = express();
  app.use(express.json({ limit: "50kb" }));
  const dbFail = (res) => res.status(500).json({ error: "Database error" });

  app.post("/api/tutor/chat", async (req, res) => {
    const { conversationId, prompt } = req.body ?? {};
    if (!validId(conversationId)) return res.status(400).json({ error: "conversationId must be 1–100 letters, digits, hyphens or underscores" });
    if (!validPrompt(prompt)) return res.status(400).json({ error: "prompt must be 1–4000 characters" });

    let history;
    try { history = await getHistory(conversationId); } catch { return dbFail(res); }

    let answer;
    try {
      const result = await llm.invoke(buildMessages(history, prompt));
      answer = typeof result?.text === "string" ? result.text.trim() : "";
      if (!answer) throw new Error("empty");
    } catch {
      return res.status(502).json({ error: "The tutor is unavailable. Please try again." }); // nothing written
    }

    try { await saveTurn(conversationId, prompt, answer); } catch { return dbFail(res); } // no false success
    res.json({ conversationId, response: answer });
  });

  // Ordinary DB-backed reads: no model call.
  app.get("/api/conversations", async (_req, res) => {
    try { res.json(await listConversations()); } catch { dbFail(res); }
  });

  app.get("/api/conversations/:id/messages", async (req, res) => {
    if (!validId(req.params.id)) return res.status(400).json({ error: "Invalid conversation ID" });
    try {
      if (!(await conversationExists(req.params.id))) return res.status(404).json({ error: "Conversation not found" });
      res.json({ conversationId: req.params.id, messages: await getHistory(req.params.id) });
    } catch { dbFail(res); }
  });

  app.use((err, _req, res, _next) => res.status(400).json({ error: "Invalid JSON body" }));
  return app;
}
