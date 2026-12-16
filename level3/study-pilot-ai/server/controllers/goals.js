import StudyGoal from "../models/StudyGoal.js";
import StudyPlan from "../models/StudyPlan.js";
function fields(body) {
  const { subject, topics, deadline, hoursPerDay, proficiency, status } = body;
  return Object.fromEntries(Object.entries({ subject, topics, deadline, hoursPerDay, proficiency, status }).filter(([, v]) => v !== undefined));
}
export async function listGoals(req, res) {
  res.json(await StudyGoal.find({ owner: req.owner }).sort({ createdAt: -1 }));
}
export async function createGoal(req, res) {
  res.status(201).json(await StudyGoal.create({ ...fields(req.body), owner: req.owner }));
}
export async function updateGoal(req, res) {
  const goal = await StudyGoal.findOneAndUpdate({ _id: req.params.id, owner: req.owner }, fields(req.body), { new: true, runValidators: true });
  if (!goal) return res.status(404).json({ error: "Goal not found" });
  res.json(goal);
}
export async function deleteGoal(req, res) {
  if (await StudyPlan.exists({ owner: req.owner, goalId: req.params.id })) return res.status(409).json({ error: "Delete associated plans first" });
  const goal = await StudyGoal.findOneAndDelete({ _id: req.params.id, owner: req.owner });
  if (!goal) return res.status(404).json({ error: "Goal not found" });
  res.status(204).end();
}
