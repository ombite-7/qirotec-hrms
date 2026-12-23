import Notification from "../models/Notification.js";
import DeviceToken from "../models/DeviceToken.js";
import { dispatchPushForNotification } from "../utils/fcmPush.js";

const VALID_PLATFORMS = new Set(["android", "ios"]);

const removeDuplicateProfileUploadNotifications = (notifications) => {
  const uniqueNotifications = [];
  const seenUploads = new Map();

  notifications.forEach((notification) => {
    if (!notification.message?.startsWith("New profile document uploaded and waiting for verification:")) {
      uniqueNotifications.push(notification);
      return;
    }

    const timestamp = new Date(notification.timestamp).getTime();
    const key = [
      notification.role,
      notification.relatedUser?.toString() || "",
      [...(notification.documentTypes || [])].sort().join(","),
      notification.message,
      Number.isFinite(timestamp) ? Math.floor(timestamp / 1000) : notification._id?.toString(),
    ].join("|");
    const existingIndex = seenUploads.get(key);

    if (existingIndex === undefined) {
      seenUploads.set(key, uniqueNotifications.length);
      uniqueNotifications.push(notification);
    } else if (uniqueNotifications[existingIndex].readStatus && !notification.readStatus) {
      uniqueNotifications[existingIndex] = notification;
    }
  });

  return uniqueNotifications;
};

const getNotificationRoles = (role) => role === "manager"
  ? ["admin", "manager"]
  : ["team_lead", "tech_lead"].includes(role)
    ? ["leader", role]
    : [role];

const getNotificationAccessQuery = (user) => ({
  $or: [
    { recipient: user._id },
    { role: { $in: getNotificationRoles(user.role) }, recipient: { $exists: false } },
  ],
});

const isRequestingOwnNotifications = (userId, user) =>
  String(userId) === String(user._id);

// Get notifications for a user
export const getNotifications = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!isRequestingOwnNotifications(userId, req.user)) {
      return res.status(403).json({ message: "You can only view your own notifications" });
    }
    const notifications = await Notification.find(getNotificationAccessQuery(req.user)).sort({ timestamp: -1 });
    res.status(200).json(removeDuplicateProfileUploadNotifications(notifications));
  } catch (error) {
    res.status(500).json({ message: "Error fetching notifications", error: error.message });
  }
};

// Mark notification as read
export const markAsRead = async (req, res) => {
  try {
    const { id } = req.params;
    const notification = await Notification.findOneAndUpdate(
      { _id: id, ...getNotificationAccessQuery(req.user) },
      { $set: { readStatus: true } },
      { new: true }
    );
    if (!notification) return res.status(404).json({ message: "Notification not found" });
    res.status(200).json(notification);
  } catch (error) {
    res.status(500).json({ message: "Error marking notification as read", error: error.message });
  }
};

// Mark ALL notifications as read for a user
export const markAllAsRead = async (req, res) => {
  try {
    const { userId } = req.params;
    if (!isRequestingOwnNotifications(userId, req.user)) {
      return res.status(403).json({ message: "You can only update your own notifications" });
    }
    await Notification.updateMany(
      {
        readStatus: false,
        ...getNotificationAccessQuery(req.user),
      },
      { readStatus: true }
    );
    res.status(200).json({ message: "All notifications marked as read" });
  } catch (error) {
    res.status(500).json({ message: "Error marking all notifications as read", error: error.message });
  }
};

// Create a new notification
export const createNotification = async ({ message, role, triggeredBy, recipient, relatedUser, documentTypes, uploadEventKey }) => {
  try {
    const notification = new Notification({
      message,
      role,
      triggeredBy,
      recipient,
      relatedUser,
      documentTypes,
      uploadEventKey,
    });
    await notification.save();

    // Emit real-time notification to targeted rooms only
    if (global.io) {
      if (recipient) {
        // Emit only to the specific user's room
        global.io.to(`user:${recipient.toString()}`).emit("new-notification", notification.toObject());
      } else if (role) {
        // Emit to all users in the role room
        global.io.to(`role:${role}`).emit("new-notification", notification.toObject());
      }
    }

    // Non-blocking, failure-isolated FCM push delivery
    void dispatchPushForNotification(notification);

    return notification;
  } catch (error) {
    if (error.code === 11000 && uploadEventKey) {
      const existingNotification = await Notification.findOne({ uploadEventKey });
      if (existingNotification) return existingNotification;
    }
    console.error("Error creating notification:", error);
    throw error;
  }
};

// Register or reassign an FCM device token for the authenticated user
export const registerDeviceToken = async (req, res) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({ message: "Not authorized" });
    }

    const token = typeof req.body?.token === "string" ? req.body.token.trim() : "";
    const platform =
      typeof req.body?.platform === "string" ? req.body.platform.trim().toLowerCase() : "";

    if (!token) {
      return res.status(400).json({ message: "Device token is required" });
    }
    if (!VALID_PLATFORMS.has(platform)) {
      return res.status(400).json({ message: "Valid platform ('android' or 'ios') is required" });
    }

    const now = new Date();
    const updatePayload = {
      user: req.user._id,
      token,
      platform,
      isActive: true,
      lastUsedAt: now,
    };

    let deviceToken;
    try {
      deviceToken = await DeviceToken.findOneAndUpdate(
        { token },
        { $set: updatePayload },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );
    } catch (error) {
      if (error?.code === 11000) {
        deviceToken = await DeviceToken.findOneAndUpdate(
          { token },
          {
            $set: {
              user: req.user._id,
              platform,
              isActive: true,
              lastUsedAt: now,
            },
          },
          { new: true }
        );
      } else {
        throw error;
      }
    }

    return res.status(200).json({
      message: "Device token registered",
      deviceToken,
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error registering device token",
      error: error.message,
    });
  }
};

// Deactivate an FCM device token owned by the authenticated user
export const unregisterDeviceToken = async (req, res) => {
  try {
    if (!req.user?._id) {
      return res.status(401).json({ message: "Not authorized" });
    }

    const rawToken =
      typeof req.body?.token === "string"
        ? req.body.token
        : typeof req.query?.token === "string"
          ? req.query.token
          : "";
    const token = rawToken.trim();

    if (!token) {
      return res.status(400).json({ message: "Device token is required" });
    }

    const updated = await DeviceToken.findOneAndUpdate(
      { token, user: req.user._id },
      { $set: { isActive: false, lastUsedAt: new Date() } },
      { new: true }
    );

    return res.status(200).json({
      message: "Device token unregistered",
      unregistered: Boolean(updated),
    });
  } catch (error) {
    return res.status(500).json({
      message: "Error unregistering device token",
      error: error.message,
    });
  }
};
