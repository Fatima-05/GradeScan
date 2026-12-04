import mongoose from "mongoose";

const resultSchema = new mongoose.Schema({
  registrationNumber: { type: String, required: true },
  studentName: { type: String },

  quiz: { type: mongoose.Schema.Types.ObjectId, ref: "Quiz" }, // optional for QR-only results
  quizTitle: { type: String, required: true },
  set: { type: String, required: true },
  className: { type: String },
  subject: { type: String },
  teacherEmail: { type: String, required: true }, // set from verified JWT

  answers: [
    {
      questionNumber: Number,
      studentAnswer: String, // "A"/"B"/"C"/"D"/"X" or "" for blank
      status: { type: String, enum: ["correct", "wrong", "blank", "invalid"] },
      confidence: { type: Number, min: 0, max: 1 },
      needsReview: { type: Boolean, default: false },
    },
  ],

  correctCount: { type: Number, required: true },
  wrongCount: { type: Number, required: true },
  blankCount: { type: Number, required: true },

  score: { type: Number, required: true },
  maxQuestions: { type: Number, required: true },
  percentage: { type: Number, required: true },
  grade: { type: String, required: true },
  negativeApplied: { type: Number, default: 0 },

  status: {
    type: String,
    enum: ["pending_review", "confirmed"],
    default: "confirmed",
  },
  reviewed: { type: Boolean, default: true },
  reviewedAt: { type: Date },

  gradedAt: { type: Date, default: Date.now },
  sourceFile: { type: String },
});

const Result = mongoose.model("Result", resultSchema);

export default Result;
