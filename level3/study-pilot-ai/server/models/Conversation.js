import mongoose from "mongoose";
import { randomUUID } from "node:crypto";

const message = new mongoose.Schema({
  role: { type: String, enum: ["user", "assistant"], required: true },
  content: { type: String, required: true, maxlength: 30000 },
}, { _id: false });

// One document lets MongoDB save a complete turn atomically.
const conversation = new mongoose.Schema({
  owner: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, immutable: true, index: true },
  _id: { type: String, default: () => randomUUID() },
  title: { type: String, default: "New chat" },
  planId: { type: mongoose.Schema.Types.ObjectId, ref: "StudyPlan", default: null },
  messages: [message],
}, { timestamps: true, optimisticConcurrency: true });

export default mongoose.model("Conversation", conversation);
