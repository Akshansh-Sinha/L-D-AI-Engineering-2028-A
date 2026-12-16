import mongoose from "mongoose";

export const User = mongoose.model("User", new mongoose.Schema({
  email: { type: String, required: true, unique: true },
  salt: { type: String, required: true, select: false },
  passwordHash: { type: String, required: true, select: false },
}, { timestamps: true }));

export const Session = mongoose.model("Session", new mongoose.Schema({
  _id: String,
  user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  expiresAt: { type: Date, required: true, expires: 0 },
}));
