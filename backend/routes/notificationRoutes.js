import express from "express";
import {
  getNotifications,
  markAsRead,
  markAllAsRead,
  registerDeviceToken,
  unregisterDeviceToken,
} from "../controllers/notificationController.js";
import { protect } from "../middleware/authMiddleware.js";

const router = express.Router();

router.post("/device-token", protect, registerDeviceToken);
router.delete("/device-token", protect, unregisterDeviceToken);
router.get("/:userId", protect, getNotifications);
router.put("/:id/read", protect, markAsRead);
router.put("/:userId/read-all", protect, markAllAsRead);

export default router;