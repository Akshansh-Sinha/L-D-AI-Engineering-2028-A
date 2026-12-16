import mongoose from "mongoose";
const { Schema } = mongoose;

export const InterviewProfile = mongoose.model(
  "InterviewProfile",
  new Schema(
    {
      role: { type: String, required: true, trim: true, maxlength: 100 },
      experienceLevel: { type: String, required: true, enum: ["Beginner", "Intermediate", "Advanced"] },
      topics: { type: [{ type: String, trim: true, maxlength: 60 }], validate: (v) => v.length > 0 && v.every(Boolean) },
    },
    { timestamps: true },
  ),
);

export const PracticeSet = mongoose.model(
  "PracticeSet",
  new Schema(
    {
      profileId: { type: Schema.Types.ObjectId, ref: "InterviewProfile", required: true, index: true },
      questionsText: { type: String, required: true },
    },
    { timestamps: { createdAt: true, updatedAt: false } },
  ),
);

export const AnswerReview = mongoose.model(
  "AnswerReview",
  new Schema(
    {
      profileId: { type: Schema.Types.ObjectId, ref: "InterviewProfile", required: true, index: true },
      question: { type: String, required: true, maxlength: 1000 },
      answer: { type: String, required: true, maxlength: 8000 },
      rubric: { type: String, enum: ["conceptual", "coding"], default: "conceptual" },
      feedback: { type: String, required: true },
    },
    { timestamps: { createdAt: true, updatedAt: false } },
  ),
);
