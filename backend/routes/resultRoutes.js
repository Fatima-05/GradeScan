import express from "express";
import { authenticate, authorize } from "../middleware/auth.js";
import {
  saveResultController,
  getTeacherResultsController,
} from "../controllers/resultController.js";

const router = express.Router();

router.post("/", authenticate, authorize("faculty"), saveResultController);
router.get("/teacher", authenticate, authorize("faculty"), getTeacherResultsController);

export default router;
