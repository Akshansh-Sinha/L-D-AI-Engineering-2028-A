import StudyPlan from "../models/StudyPlan.js";
import StudyGoal from "../models/StudyGoal.js";
export async function listPlans(req, res) {
  res.json(await StudyPlan.find().populate("goalId", "subject").sort({ createdAt: -1 }));
}
export async function getPlan(req, res) {
  const plan = await StudyPlan.findById(req.params.id).populate("goalId", "subject");
  if (!plan) return res.status(404).json({ error: "Plan not found" });
  res.json(plan);
}
export async function createPlan(req, res) {
  const { goalId, title, generatedPlan, tasks = [] } = req.body;
  if (!await StudyGoal.exists({ _id: goalId })) return res.status(404).json({ error: "Goal not found" });
  res.status(201).json(await StudyPlan.create({ goalId, title, generatedPlan, tasks, source: "manual" }));
}

export async function updatePlan(req, res) {
  const { title, generatedPlan, tasks } = req.body;
  const updates = Object.fromEntries(Object.entries({ title, generatedPlan, tasks }).filter(([, v]) => v !== undefined));
  const plan = await StudyPlan.findByIdAndUpdate(req.params.id, updates, { new: true, runValidators: true });
  if (!plan) return res.status(404).json({ error: "Plan not found" });
  res.json(plan);
}
export async function deletePlan(req, res) {
  if (!await StudyPlan.findByIdAndDelete(req.params.id)) return res.status(404).json({ error: "Plan not found" });
  res.status(204).end();
}

