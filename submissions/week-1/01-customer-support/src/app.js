import express from "express";
import { validate, buildPrompt } from "./policy.js";

// `generate` is injected so tests can stub the model.
export function createApp(generate) {
  const app = express();
  app.use(express.json());

  app.post("/support/reply", async (req, res) => {
    const error = validate(req.body);
    if (error) return res.status(400).json({ error });
    try {
      const text = await generate(buildPrompt(req.body));
      if (typeof text !== "string" || !text.trim()) throw new Error("empty");
      res.json({ response: text.trim() });
    } catch {
      res.status(502).json({ error: "Could not generate a reply. Please try again." });
    }
  });

  // invalid JSON bodies -> 400
  app.use((err, _req, res, _next) => res.status(400).json({ error: "Invalid JSON body" }));
  return app;
}
