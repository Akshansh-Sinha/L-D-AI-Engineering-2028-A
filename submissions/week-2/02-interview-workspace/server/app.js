import express from "express";
import cors from "cors";
import { InterviewProfile, PracticeSet, AnswerReview } from "./models/index.js";
import { makeAiService } from "./services/ai.service.js";

const isId = (v) => typeof v === "string" && /^[a-f0-9]{24}$/i.test(v);
const LEVELS = ["Beginner", "Intermediate", "Advanced"];

export function createApp(llm, { origin = "http://localhost:5173" } = {}) {
  const ai = makeAiService(llm);
  const app = express();
  app.use(cors({ origin }));
  app.use(express.json({ limit: "100kb" }));
  // wrap async handlers so database errors become 500
  const h = (fn) => (req, res, next) => fn(req, res).catch(next);

  app.post("/api/profiles", h(async (req, res) => {
    const { role, experienceLevel, topics } = req.body ?? {};
    if (typeof role !== "string" || !role.trim() || !LEVELS.includes(experienceLevel) ||
        !Array.isArray(topics) || !topics.length || topics.some((t) => typeof t !== "string" || !t.trim())) {
      return res.status(400).json({ error: "role, experienceLevel (Beginner/Intermediate/Advanced) and non-empty topics[] are required" });
    }
    res.status(201).json(await InterviewProfile.create({ role, experienceLevel, topics }));
  }));

  app.get("/api/profiles", h(async (_req, res) => {
    res.json(await InterviewProfile.find().sort({ createdAt: -1 }).lean());
  }));

  app.post("/api/practice/generate", h(async (req, res) => {
    const { profileId, questionCount } = req.body ?? {};
    if (!isId(profileId) || !Number.isInteger(questionCount) || questionCount < 1 || questionCount > 10) {
      return res.status(400).json({ error: "profileId and integer questionCount 1–10 are required" });
    }
    const profile = await InterviewProfile.findById(profileId).lean();
    if (!profile) return res.status(404).json({ error: "Profile not found" });
    let questionsText;
    try {
      questionsText = await ai.generateQuestions(profile, questionCount);
    } catch {
      return res.status(502).json({ error: "Could not generate questions. Please try again." });
    }
    res.status(201).json(await PracticeSet.create({ profileId, questionsText }));
  }));

  app.post("/api/practice/review", h(async (req, res) => {
    const { profileId, question, answer, rubric = "conceptual" } = req.body ?? {};
    const text = (v, max) => typeof v === "string" && v.trim() && v.length <= max;
    if (!isId(profileId) || !text(question, 1000) || !text(answer, 8000) || !["conceptual", "coding"].includes(rubric)) {
      return res.status(400).json({ error: "profileId, question (≤1000), answer (≤8000) and rubric (conceptual|coding) are required" });
    }
    const profile = await InterviewProfile.findById(profileId).lean();
    if (!profile) return res.status(404).json({ error: "Profile not found" });
    let feedback;
    try {
      feedback = await ai.reviewAnswer(profile, question.trim(), answer.trim(), rubric);
    } catch {
      return res.status(502).json({ error: "Could not evaluate the answer. Please try again." });
    }
    res.status(201).json(await AnswerReview.create({ profileId, question: question.trim(), answer: answer.trim(), rubric, feedback }));
  }));

  app.get("/api/profiles/:id/reviews", h(async (req, res) => {
    if (!isId(req.params.id)) return res.status(400).json({ error: "Invalid profile ID" });
    if (!(await InterviewProfile.exists({ _id: req.params.id }))) return res.status(404).json({ error: "Profile not found" });
    res.json(await AnswerReview.find({ profileId: req.params.id }).sort({ createdAt: -1 }).lean());
  }));

  app.get("/api/profiles/:id/practice", h(async (req, res) => {
    if (!isId(req.params.id)) return res.status(400).json({ error: "Invalid profile ID" });
    res.json(await PracticeSet.find({ profileId: req.params.id }).sort({ createdAt: -1 }).lean());
  }));

  app.use((err, _req, res, _next) => {
    if (err.type === "entity.parse.failed" || err.status === 400) return res.status(400).json({ error: "Invalid JSON body" });
    if (err.name === "ValidationError") return res.status(400).json({ error: "Validation failed" });
    console.error(err.name);
    res.status(500).json({ error: "Server error" });
  });
  return app;
}
