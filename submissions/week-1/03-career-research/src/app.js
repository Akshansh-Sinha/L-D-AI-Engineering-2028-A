import express from "express";
import { validate, profileMessage } from "./profile.js";
import { finalText, toolCallNames, retrievedUrls } from "./messages.js";

export function createApp(runAgent) {
  const app = express();
  app.use(express.json());
  app.post("/career/analyze", async (req, res) => {
    const error = validate(req.body);
    if (error) return res.status(400).json({ error });
    try {
      const messages = await runAgent(profileMessage(req.body));
      let text = finalText(messages);
      if (!text) throw new Error("empty");
      const searched = toolCallNames(messages).length > 0;
      if (!searched) {
        text = "NOTE: no live search was performed, so market claims below are not backed by retrieved evidence.\n\n" + text;
      }
      const urls = retrievedUrls(messages);
      if (urls.length) text += "\n\nSources actually retrieved by search:\n" + urls.map((u) => `- ${u}`).join("\n");
      res.json({ response: text });
    } catch {
      res.status(502).json({ error: "Could not complete the analysis. Please try again." });
    }
  });
  app.use((err, _req, res, _next) => res.status(400).json({ error: "Invalid JSON body" }));
  return app;
}
