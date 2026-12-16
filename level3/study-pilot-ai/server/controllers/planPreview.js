import StudyGoal from "../models/StudyGoal.js";
import StudyPlan from "../models/StudyPlan.js";
import { generateStudyPlan } from "../services/planner.service.js";
import { planWindow, goalVersion, validObjectId, MAX_PLAN_CHARS } from "../services/planWindow.js";

// POST /api/plans/preview — generate only; never writes a StudyPlan.
export async function previewPlan(req, res) {
  const { goalId } = req.body ?? {};
  if (!validObjectId(goalId)) return res.status(400).json({ error: "A valid goal ID is required" });

  let goal;
  try {
    goal = await StudyGoal.findOne({ _id: goalId, owner: req.owner });
  } catch {
    return res.status(500).json({ error: "Database error" });
  }
  if (!goal) return res.status(404).json({ error: "Study goal not found" });

  // Hours and deadline come from the database, never from the client.
  const window = planWindow(goal);
  if (window.error) return res.status(400).json({ error: window.error });

  let generatedPlan;
  try {
    generatedPlan = await generateStudyPlan(goal, window.days);
  } catch {
    return res.status(502).json({ error: "Could not generate a plan. Please try again." });
  }
  res.json({
    goalId: String(goal._id),
    days: window.days,
    availableHours: window.availableHours,
    goalVersion: goalVersion(goal),
    generatedPlan,
  });
}

// POST /api/plans/confirm — saves the student-approved draft; no model call.
export async function confirmPlan(req, res) {
  const { goalId, goalVersion: version, generatedPlan } = req.body ?? {};
  if (!validObjectId(goalId)) return res.status(400).json({ error: "A valid goal ID is required" });
  if (typeof version !== "string" || Number.isNaN(Date.parse(version))) {
    return res.status(400).json({ error: "goalVersion from the preview is required" });
  }
  if (typeof generatedPlan !== "string" || !generatedPlan.trim() || generatedPlan.length > MAX_PLAN_CHARS) {
    return res.status(400).json({ error: `generatedPlan must be 1–${MAX_PLAN_CHARS} characters` });
  }

  try {
    const goal = await StudyGoal.findOne({ _id: goalId, owner: req.owner });
    if (!goal) return res.status(404).json({ error: "Study goal not found" });
    const window = planWindow(goal); // revalidate the date at confirmation time
    if (window.error) return res.status(400).json({ error: window.error });
    if (goalVersion(goal) !== new Date(version).toISOString()) {
      return res.status(409).json({ error: "The goal changed after this preview. Generate a new preview." });
    }
    const plan = await StudyPlan.create({
      owner: req.owner,
      goalId: goal._id,
      title: `AI Study Plan: ${goal.subject}`.slice(0, 120),
      generatedPlan: generatedPlan.trim(),
      source: "ai",
      tasks: [],
    });
    res.status(201).json(plan);
  } catch {
    res.status(500).json({ error: "Database error" });
  }
}
