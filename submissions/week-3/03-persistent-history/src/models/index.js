import mongoose from "mongoose";
const { Schema } = mongoose;

// _id is the client-supplied conversation ID (a string), so it is "compatible" with Message.conversationId.
export const Conversation = mongoose.model("Conversation", new Schema(
  { _id: { type: String, required: true }, title: { type: String, required: true, maxlength: 100 } },
  { timestamps: true },
));

const messageSchema = new Schema(
  {
    conversationId: { type: String, required: true }, // plain reference; NOT an enforced foreign key
    role: { type: String, enum: ["user", "assistant"], required: true },
    content: { type: String, required: true },
  },
  { timestamps: true },
);
messageSchema.index({ conversationId: 1, createdAt: 1, _id: 1 }); // history retrieval order + tie-breaker
export const Message = mongoose.model("Message", messageSchema);
