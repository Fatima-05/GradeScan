import Result from "../models/result.js";
import Quiz from "../models/quiz.js";

function computeGrade(percentage, passing = 50) {
  if (percentage >= 85) return "A";
  if (percentage >= 75) return "B";
  if (percentage >= 65) return "C";
  if (percentage >= passing) return "D";
  return "F";
}

const toNumber = (value, fallback = 0) => {
  const number = Number(value);
  return Number.isFinite(number) ? number : fallback;
};

export const saveResultController = async (req, res) => {
  try {
    const {
      registrationNumber,
      studentName,
      quizTitle,
      set,
      className,
      subject,
      answers,
      correctCount,
      wrongCount,
      blankCount,
      score,
      maxQuestions,
      percentage,
      negativeApplied,
      sourceFile,
      quizId,
    } = req.body;

    if (!registrationNumber || !quizTitle || !set) {
      return res.status(400).json({
        error: { message: "Missing required result fields" },
      });
    }

    let quizDoc = null;

    if (quizId) {
      quizDoc = await Quiz.findOne({
        _id: quizId,
        teacherEmail: req.user.email,
      });

      if (!quizDoc) {
        return res.status(404).json({
          error: { message: "Quiz not found for this teacher" },
        });
      }
    } else {
      quizDoc = await Quiz.findOne({
        title: quizTitle,
        set,
        teacherEmail: req.user.email,
      });
    }

    const numericPercentage = toNumber(percentage);
    const grade = computeGrade(numericPercentage, quizDoc?.passing ?? 50);

    const resultFields = {
      registrationNumber,
      studentName: studentName || "",
      quiz: quizDoc?._id,
      quizTitle,
      set,
      className: className || quizDoc?.className || "",
      subject: subject || quizDoc?.subject || "",
      teacherEmail: req.user.email,
      answers: Array.isArray(answers) ? answers : [],
      correctCount: toNumber(correctCount),
      wrongCount: toNumber(wrongCount),
      blankCount: toNumber(blankCount),
      score: toNumber(score),
      maxQuestions: toNumber(maxQuestions, 16),
      percentage: numericPercentage,
      grade,
      negativeApplied: toNumber(negativeApplied),
      sourceFile: sourceFile || "",
      status: "confirmed",
      reviewed: true,
      reviewedAt: new Date(),
      gradedAt: new Date(),
    };

    const resultFilter = quizDoc
      ? {
          teacherEmail: req.user.email,
          quiz: quizDoc._id,
          registrationNumber,
        }
      : {
          teacherEmail: req.user.email,
          quizTitle,
          set,
          registrationNumber,
        };

    const existingResult = await Result.findOne(resultFilter);

    const result = existingResult
      ? await Result.findOneAndUpdate(resultFilter, resultFields, {
          new: true,
          runValidators: true,
        })
      : await Result.create(resultFields);

    res.status(existingResult ? 200 : 201).json({
      data: result,
      replaced: Boolean(existingResult),
    });
  } catch (error) {
    res.status(500).json({
      error: { message: "Error saving result: " + error.message },
    });
  }
};

export const getTeacherResultsController = async (req, res) => {
  try {
    const results = await Result.find({
      teacherEmail: req.user.email,
    }).sort({ gradedAt: -1 });

    res.json(results);
  } catch (error) {
    res.status(500).json({
      error: { message: "Error fetching results: " + error.message },
    });
  }
};
