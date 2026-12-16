import mongoose from "mongoose";
const { Schema } = mongoose;

export const Rubric = mongoose.model("Rubric", new Schema({
  title: { type: String, required: true, trim: true, maxlength: 150 },
  assignmentInstructions: { type: String, required: true, maxlength: 5000 },
  criteria: {
    type: [new Schema({ name: { type: String, required: true, trim: true, maxlength: 80 }, description: { type: String, required: true, trim: true, maxlength: 500 } }, { _id: false })],
    validate: (v) => v.length > 0,
  },
}, { timestamps: true }));

export const Submission = mongoose.model("Submission", new Schema({
  rubricId: { type: Schema.Types.ObjectId, ref: "Rubric", required: true, index: true },
  projectName: { type: String, required: true, trim: true, maxlength: 150 },
  summary: { type: String, required: true, maxlength: 5000 },
  codeExcerpt: { type: String, default: "", maxlength: 10000 },
  status: { type: String, enum: ["pending", "reviewed"], default: "pending" },
}, { timestamps: true }));

export const Review = mongoose.model("Review", new Schema({
  submissionId: { type: Schema.Types.ObjectId, ref: "Submission", required: true, index: true },
  draftFeedback: { type: String, required: true },
  finalFeedback: { type: String }, // only set on approval, never overwrites the draft
  status: { type: String, enum: ["draft", "approved"], default: "draft" },
}, { timestamps: true }));
