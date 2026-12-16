import StudyPlan from "../models/StudyPlan.js";
import StudyGoal from "../models/StudyGoal.js";
export async function listPlans(req, res) {
  res.json(await StudyPlan.find({ owner: req.owner }).populate({ path: "goalId", select: "subject", match: { owner: req.owner } }).sort({ createdAt: -1 }));
}
export async function getPlan(req, res) {
  const plan = await StudyPlan.findOne({ _id: req.params.id, owner: req.owner }).populate({ path: "goalId", select: "subject", match: { owner: req.owner } });
  if (!plan) return res.status(404).json({ error: "Plan not found" });
  res.json(plan);
}
export async function createPlan(req, res) {
  const { goalId, title, generatedPlan, tasks = [] } = req.body;
  if (typeof goalId !== "string" || !await StudyGoal.exists({ _id: goalId, owner: req.owner })) return res.status(404).json({ error: "Goal not found" });
  res.status(201).json(await StudyPlan.create({ owner: req.owner, goalId, title, generatedPlan, tasks, source: "manual" }));
}

export async function updatePlan(req, res) {
  const { title, generatedPlan, tasks } = req.body;
  const updates = Object.fromEntries(Object.entries({ title, generatedPlan, tasks }).filter(([, v]) => v !== undefined));
  const plan = await StudyPlan.findOneAndUpdate({ _id: req.params.id, owner: req.owner }, updates, { new: true, runValidators: true });
  if (!plan) return res.status(404).json({ error: "Plan not found" });
  res.json(plan);
}
export async function deletePlan(req, res) {
  if (!await StudyPlan.findOneAndDelete({ _id: req.params.id, owner: req.owner })) return res.status(404).json({ error: "Plan not found" });
  res.status(204).end();
}

