import express from "express";
import cors from "cors";
import { Rubric, Submission, Review } from "./models/index.js";
import { makeReviewer } from "./services/llm.service.js";

const isId = (v) => typeof v === "string" && /^[a-f0-9]{24}$/i.test(v);
const text = (v, max) => typeof v === "string" && v.trim().length > 0 && v.length <= max;

export function createApp(llm, { origin = "http://localhost:5173" } = {}) {
  const draftReview = makeReviewer(llm);
  const app = express();
  app.use(cors({ origin }));
  app.use(express.json({ limit: "100kb" }));
  const h = (fn) => (req, res, next) => fn(req, res).catch(next);
  const bad = (res, msg) => res.status(400).json({ error: msg });

  app.post("/api/rubrics", h(async (req, res) => {
    const { title, assignmentInstructions, criteria } = req.body ?? {};
    if (!text(title, 150) || !text(assignmentInstructions, 5000) || !Array.isArray(criteria) || !criteria.length ||
        criteria.some((c) => !text(c?.name, 80) || !text(c?.description, 500))) {
      return bad(res, "title, assignmentInstructions and at least one criterion {name, description} are required");
    }
    res.status(201).json(await Rubric.create({ title, assignmentInstructions, criteria: criteria.map(({ name, description }) => ({ name, description })) }));
  }));

  app.get("/api/rubrics", h(async (_req, res) => res.json(await Rubric.find().sort({ createdAt: -1 }).lean())));

  app.post("/api/submissions", h(async (req, res) => {
    const { rubricId, projectName, summary, codeExcerpt = "" } = req.body ?? {};
    if (!isId(rubricId) || !text(projectName, 150) || !text(summary, 5000) || typeof codeExcerpt !== "string" || codeExcerpt.length > 10000) {
      return bad(res, "rubricId, projectName, summary (≤5000) and optional codeExcerpt (≤10000) are required");
    }
    if (!(await Rubric.exists({ _id: rubricId }))) return res.status(404).json({ error: "Rubric not found" });
    res.status(201).json(await Submission.create({ rubricId, projectName, summary, codeExcerpt }));
  }));

  app.get("/api/submissions", h(async (_req, res) =>
    res.json(await Submission.find().populate("rubricId", "title").sort({ createdAt: -1 }).lean())));

  // Generate a DRAFT. Failed model calls create nothing; approval is a separate explicit step.
  app.post("/api/submissions/:id/reviews", h(async (req, res) => {
    if (!isId(req.params.id)) return bad(res, "Invalid submission ID");
    const submission = await Submission.findById(req.params.id).lean();
    if (!submission) return res.status(404).json({ error: "Submission not found" });
    const rubric = await Rubric.findById(submission.rubricId).lean();
    if (!rubric) return res.status(404).json({ error: "Rubric not found" });
    let draftFeedback;
    try {
      draftFeedback = await draftReview(rubric, submission);
    } catch {
      return res.status(502).json({ error: "Could not generate a review. Please try again." });
    }
    res.status(201).json(await Review.create({ submissionId: submission._id, draftFeedback, status: "draft" }));
  }));

  app.get("/api/submissions/:id/reviews", h(async (req, res) => {
    if (!isId(req.params.id)) return bad(res, "Invalid submission ID");
    if (!(await Submission.exists({ _id: req.params.id }))) return res.status(404).json({ error: "Submission not found" });
    res.json(await Review.find({ submissionId: req.params.id }).sort({ createdAt: -1 }).lean());
  }));

  app.patch("/api/reviews/:id/approve", h(async (req, res) => {
    if (!isId(req.params.id)) return bad(res, "Invalid review ID");
    const { finalFeedback } = req.body ?? {};
    if (!text(finalFeedback, 20000)) return bad(res, "finalFeedback (1–20000 characters) is required");
    // Atomic state transition: only a draft can become approved, so a second approval matches nothing.
    const review = await Review.findOneAndUpdate(
      { _id: req.params.id, status: "draft" },
      { status: "approved", finalFeedback: finalFeedback.trim() },
      { new: true },
    );
    if (!review) {
      return (await Review.exists({ _id: req.params.id }))
        ? res.status(409).json({ error: "Review is already approved" })
        : res.status(404).json({ error: "Review not found" });
    }
    await Submission.updateOne({ _id: review.submissionId }, { status: "reviewed" });
    res.json(review);
  }));

  app.use((err, _req, res, _next) => {
    if (err.type === "entity.parse.failed" || err.name === "ValidationError") return bad(res, "Invalid request");
    console.error(err.name);
    res.status(500).json({ error: "Server error" });
  });
  return app;
}
