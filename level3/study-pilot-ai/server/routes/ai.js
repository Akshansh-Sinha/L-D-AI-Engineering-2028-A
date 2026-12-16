import { Router } from "express";
import { chat } from "../controllers/ai.js";
import Conversation from "../models/Conversation.js";
import StudyPlan from "../models/StudyPlan.js";
import { validId } from "../services/memory.service.js";

const router = Router();
router.post("/chat", chat);
router.get("/conversations", async (req, res) => {
  res.json(await Conversation.find({ owner: req.owner }).select("title planId updatedAt").sort({ updatedAt: -1 }));
});
router.post("/conversations", async (req, res) => {
  const { planId = null } = req.body ?? {};
  if (planId !== null && (typeof planId !== "string" || !/^[a-f\d]{24}$/i.test(planId))) {
    return res.status(400).json({ error: "Invalid plan ID" });
  }
  if (planId && !await StudyPlan.exists({ _id: planId, owner: req.owner })) {
    return res.status(404).json({ error: "Plan not found" });
  }
  res.status(201).json(await Conversation.create({ planId, owner: req.owner }));
});

router.param("id", (req, res, next, id) => {
  if (!validId(id)) return res.status(400).json({ error: "Invalid conversation ID" });
  next();
});
router.get("/conversations/:id", async (req, res) => {
  const thread = await Conversation.findOne({ _id: req.params.id, owner: req.owner });
  if (!thread) return res.status(404).json({ error: "Chat not found" });
  res.json(thread);
});
router.delete("/conversations/:id", async (req, res) => {
  const deleted = await Conversation.findOneAndDelete({ _id: req.params.id, owner: req.owner });
  if (!deleted) return res.status(404).json({ error: "Chat not found" });
  res.sendStatus(204);
});
export default router;
