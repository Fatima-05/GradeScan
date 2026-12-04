import Quiz from "../models/quiz.js";
import Result from "../models/result.js";

export const quizController = (req, res) => {
  // Teacher email comes from the verified token, never from the request body
  const newQuiz = new Quiz({
    ...req.body,
    teacherEmail: req.user.email,
  });

  newQuiz
    .save()
    .then(() => res.status(201).send("Quiz added successfully"))
    .catch((error) => res.status(500).send("Error adding quiz: " + error));
};

export const quizGetController = async (req, res) => {
  try {
    let filter = {};

    if (req.user?.role === "faculty") {
      // Teachers only see quizzes they own
      filter = { teacherEmail: req.user.email };
    }

    const quizzes = await Quiz.find(filter);
    res.json(quizzes);
  } catch (error) {
    res.status(500).send("Error fetching quizzes: " + error);
  }
};

export const quizUpdateController = async (req, res) => {
  try {
    const { _id, teacherEmail, ...updates } = req.body;

    const quiz = await Quiz.findOneAndUpdate(
      { _id: req.params.id, teacherEmail: req.user.email },
      { ...updates, teacherEmail: req.user.email },
      { new: true, runValidators: true }
    );

    if (!quiz) {
      return res.status(404).json({
        error: { message: "Quiz not found" },
      });
    }

    res.json({ data: quiz });
  } catch (error) {
    res.status(500).json({
      error: { message: "Error updating quiz: " + error.message },
    });
  }
};

export const quizDeleteController = async (req, res) => {
  try {
    const quiz = await Quiz.findOneAndDelete({
      _id: req.params.id,
      teacherEmail: req.user.email,
    });

    if (!quiz) {
      return res.status(404).json({
        error: { message: "Quiz not found" },
      });
    }

    // Deleting a quiz also removes its linked results.
    await Result.deleteMany({
      quiz: quiz._id,
      teacherEmail: req.user.email,
    });

    res.json({ message: "Quiz and its results deleted" });
  } catch (error) {
    res.status(500).json({
      error: { message: "Error deleting quiz: " + error.message },
    });
  }
};
