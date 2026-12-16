import { llm } from "../services/llm.service.js";
import { STUDY_ASSISTANT_SYSTEM_PROMPT } from "../prompts/ChatSystemPrompt.js";
import StudyGoal from "../models/StudyGoal.js";
import StudyPlan from "../models/StudyPlan.js";
import { generateStudyPlan } from "../services/planner.service.js";
import Conversation from "../models/Conversation.js";
import { validId, validPrompt, reply } from "../services/memory.service.js";

export async function generatePlan(req, res) {
  // Identify the goal
  try {

    // Step 1 — Extract goal ID
    const { goalId } = req.body ?? {};

    // Step 2 — Validate goal ID
    if (
      typeof goalId !== "string" || !/^[a-f0-9]{24}$/i.test(goalId)
    ) {
      return res.status(400).json({
        error: "A valid goal ID is required",
      });
    }

    // Step 3 — Fetch goal from MongoDB
    const goal = await StudyGoal.findOne({ _id: goalId, owner: req.owner });

    if (!goal) {
      return res.status(404).json({
        error: "Study goal not found",
      });
    }

    // Step 4 — Calculate available days
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);

    const deadline = new Date(goal.deadline);
    deadline.setUTCHours(0, 0, 0, 0);

    const days =
      Math.round(
        (deadline - today) /
        (1000 * 60 * 60 * 24)
      ) + 1;

    if (days <= 0) {
      return res.status(400).json({
        error: "Study goal deadline has already passed",
      });
    }

    // Keep the initial demo within the output budget
    if (days > 30) {
      return res.status(400).json({
        error: "AI plans currently support up to 30 days",
      });
    }

    // Step 5 — Generate study plan using AI
    const generatedPlan = await generateStudyPlan(
      goal,
      days
    );

    // Step 6 — Save generated plan in MongoDB
    const studyPlan = await StudyPlan.create({
      owner: req.owner,
      goalId: goal._id,

      title: `AI Study Plan: ${goal.subject}`.slice(0, 120),

      generatedPlan,

      source: "ai",

      tasks: [],
    });

    // Step 7 — Return saved study plan
    return res.status(201).json(studyPlan);

  } catch (error) {
    console.error("Plan Generation Error:", error.message);

    return res.status(500).json({
      error: "Failed to generate study plan",
    });
  }

}

export async function chat(req, res) {
  const { prompt, conversationId } = req.body ?? {};
  if (!validId(conversationId) || !validPrompt(prompt)) {
    return res.status(400).json({ error: "Provide a chat ID and 1–4000 characters." });
  }

  const thread = await Conversation.findOne({ _id: conversationId, owner: req.owner });
  if (!thread) return res.status(404).json({ error: "Conversation not found" });
  // Keep even worst-case UTF-8 transcripts below MongoDB's document size limit.
  if (thread.messages.length >= 200) {
    return res.status(409).json({ error: "100 turns reached. Start a new chat." });
  }
  const plan = thread.planId
    ? await StudyPlan.findOne({ _id: thread.planId, owner: req.owner }).populate({ path: "goalId", match: { owner: req.owner } }).lean()
    : null;
  if (thread.planId && !plan) {
    return res.status(409).json({ error: "Plan deleted. Start a new chat." });
  }

  let response;
  try {
    const system = STUDY_ASSISTANT_SYSTEM_PROMPT + "\nToday's date (India): " +
      new Date().toLocaleDateString("en-IN", { timeZone: "Asia/Kolkata", dateStyle: "long" });
    response = await reply(thread, prompt.trim(), plan, system, llm);
  } catch {
    return res.status(502).json({ error: "AI service failed. Try again." });
  }
  try {
    await thread.save();
  } catch (err) {
    if (err.name !== "VersionError" && err.name !== "DocumentNotFoundError") throw err;
    return res.status(409).json({ error: "Chat changed. Reload before retrying." });
  }
  res.json({ response, title: thread.title });
}
