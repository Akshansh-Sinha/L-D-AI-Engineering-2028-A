import express from "express";
import { validate, buildMessages } from "./prompt.js";

export function createApp(evaluate) {
  const app = express();
  app.use(express.json());
  app.post("/interview/evaluate", async (req, res) => {
    const error = validate(req.body);
    if (error) return res.status(400).json({ error });
    try {
      const text = await evaluate(buildMessages(req.body));
      if (typeof text !== "string" || !text.trim()) throw new Error("empty");
      res.json({ response: text.trim() });
    } catch {
      res.status(502).json({ error: "Could not evaluate the answer. Please try again." });
    }
  });
  app.use((err, _req, res, _next) => res.status(400).json({ error: "Invalid JSON body" }));
  return app;
}
