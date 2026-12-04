import express from "express";
import Student from "../models/student.js";
import Regrade from "../models/regrade.js";
import Result from "../models/result.js";
import { authenticate, authorize } from "../middleware/auth.js";

const router = express.Router();

// Faculty only
router.get("/students", authenticate, authorize("faculty"), async (req, res) => {
  try {
    const students = await Student.find();
    res.json(students);
  } catch (error) {
    res.status(500).send("Error fetching students: " + error);
  }
});

router.get("/regrades/teacher", authenticate, authorize("faculty"), async (req, res) => {
  try {
    const regrades = await Regrade.find({ status: "pending", teacherEmail: req.user.email });
    res.json(regrades);
  } catch (error) {
    res.status(500).send("Error fetching regrades: " + error);
  }
});

// Student only
router.get("/regrades/student", authenticate, authorize("student"), async (req, res) => {
  try {
    const regrades = await Regrade.find({ registrationNumber: req.user.registrationNumber });
    res.json(regrades);
  } catch (error) {
    res.status(500).send("Error fetching regrades: " + error);
  }
});

router.get("/grades", authenticate, authorize("student"), async (req, res) => {
  try {
    const grades = await Result.find({ registrationNumber: req.user.registrationNumber });
    res.json(grades);
  } catch (error) {
    res.status(500).send("Error fetching grades: " + error);
  }
});

export default router;
