import express from "express";
import { protect } from "../middleware/authMiddleware.js";
import {
  uploadTaskAttachments,
  uploadTaskAttachmentsToImageKit,
} from "../middleware/uploadMiddleware.js";
import {
  getIssueRecipients,
  getIssues,
  createIssue,
  updateIssue,
  deleteIssue,
} from "../controllers/issueController.js";

const router = express.Router();

router.get("/recipients", protect, getIssueRecipients);
router.get("/", protect, getIssues);
router.post("/", protect, uploadTaskAttachments, uploadTaskAttachmentsToImageKit, createIssue);
router.patch("/:id", protect, updateIssue);
router.delete("/:id", protect, deleteIssue);

export default router;
