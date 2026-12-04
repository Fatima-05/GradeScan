import { decodeQrFromImage, loadImage } from "./qr.js";
import { parseQuizQr } from "./quizQr.js";
import { analyzeSheet, LOW_CONFIDENCE } from "./omr.js";
import { extractStudentInfo } from "./ocr.js";
import { gradeQuiz } from "./grade.js";

export async function scanSheetFile(file, { ocr = true, onStep } = {}) {
  const { img, url, revoke } = await loadImage(file);

  try {
    onStep?.("qr");
    const raw = decodeQrFromImage(img);
    const key = parseQuizQr(raw);

    onStep?.("bubbles");
    const omr = analyzeSheet(img);

    let student = { name: "", regNo: "", confidence: 0, ocrError: null };

    if (ocr && omr.map && omr.method !== "failed") {
      onStep?.("ocr");
      try {
        student = await extractStudentInfo(omr.canvas, omr.map);
      } catch (error) {
        student = {
          name: "",
          regNo: "",
          confidence: 0,
          ocrError: String(error?.message || error),
        };
      }
    }

    let report = null;
    if (key && omr.method !== "failed") {
      onStep?.("grade");
      report = gradeQuiz(
        { part1: omr.part1 || [], part2: omr.part2 || [] },
        key.parts,
        {
          negativeMarking: key.negativeMarking,
          marksPerQuestion: key.marksPerQuestion,
        }
      );
    }

    return {
      raw,
      key,
      omr,
      student,
      report,
      fileName: file.name,
    };
  } finally {
    if (revoke) URL.revokeObjectURL(url);
  }
}

export function quizFromGradeScanQuiz(quiz) {
  return {
    title: quiz.title,
    set: quiz.set,
    className: quiz.className,
    subject: quiz.subject,
    negativeMarking: Number(quiz.negative) || 0,
    marksPerQuestion: 1,
    passing: Number(quiz.passing) || 50,
    parts: {
      part1: [quiz.q1, quiz.q2, quiz.q3, quiz.q4, quiz.q5, quiz.q6, quiz.q7, quiz.q8],
      part2: [quiz.q9, quiz.q10, quiz.q11, quiz.q12, quiz.q13, quiz.q14, quiz.q15, quiz.q16],
    },
  };
}

export function reportToResultPayload({ scan, quizDoc }) {
  const report = scan.report;
  const key = scan.key || (quizDoc ? quizFromGradeScanQuiz(quizDoc) : null);

  if (!report || !key) return null;

  const answers = report.perQuestion.map((item, index) => {
    const part = index < 8 ? "part1" : "part2";
    const partIndex = index % 8;
    const confidence = scan.omr?.confidence?.[part]?.[partIndex] ?? 1;

    return {
      questionNumber: index + 1,
      studentAnswer: item.chosen === "multi" ? "X" : item.chosen || "",
      status:
        item.status === "invalid"
          ? "invalid"
          : item.status === "unattempted"
            ? "blank"
            : item.status === "incorrect"
              ? "wrong"
              : "correct",
      confidence,
      needsReview: item.status === "invalid" || confidence < LOW_CONFIDENCE,
    };
  });

  return {
    registrationNumber: scan.student.regNo || "",
    studentName: scan.student.name || "",
    quizId: quizDoc?._id,
    quizTitle: key.title || quizDoc?.title || "Quiz",
    set: key.set || quizDoc?.set || "",
    className: key.className || quizDoc?.className || "",
    subject: key.subject || quizDoc?.subject || "",
    answers,
    correctCount: report.correct,
    wrongCount: report.incorrect,
    blankCount: report.unattempted,
    score: report.totalMarks,
    maxQuestions: report.perQuestion.length,
    percentage: report.percentage,
    negativeApplied: key.negativeMarking ?? quizDoc?.negative ?? 0,
    sourceFile: scan.fileName,
  };
}
