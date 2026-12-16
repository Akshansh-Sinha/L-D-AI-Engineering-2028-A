import { Conversation, Message } from "./models/index.js";

// Plain lean objects projected to the model's {role, content} shape. _id breaks createdAt ties.
export async function getHistory(conversationId) {
  return Message.find({ conversationId }).sort({ createdAt: 1, _id: 1 }).select("role content -_id").lean();
}

export const conversationExists = (id) => Conversation.exists({ _id: id });

// Called only after a successful, non-empty model answer. NOT atomic: if the second write
// fails, the conversation row may exist without this turn's messages.
export async function saveTurn(conversationId, prompt, answer) {
  const now = Date.now();
  await Conversation.updateOne(
    { _id: conversationId },
    { $setOnInsert: { title: prompt.trim().slice(0, 100) } }, // original title is kept on later turns
    { upsert: true }, // timestamps: createdAt on insert, updatedAt refreshed every turn
  );
  await Message.insertMany([
    { conversationId, role: "user", content: prompt, createdAt: new Date(now) },
    { conversationId, role: "assistant", content: answer, createdAt: new Date(now + 1) },
  ]);
}

export async function listConversations() {
  const rows = await Conversation.find().sort({ updatedAt: -1, _id: 1 }).lean();
  return rows.map((c) => ({ id: c._id, title: c.title, updatedAt: c.updatedAt }));
}
