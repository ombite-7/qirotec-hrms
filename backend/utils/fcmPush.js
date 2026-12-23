import { getFirebaseMessaging } from "../config/firebaseAdmin.js";
import DeviceToken from "../models/DeviceToken.js";
import User from "../models/User.js";

const FCM_BATCH_LIMIT = 500;

const PERMANENT_TOKEN_ERROR_CODES = new Set([
  "messaging/registration-token-not-registered",
  "messaging/invalid-registration-token",
]);

/**
 * Maps a notification's target `role` to the eligible `User.role` values
 * matching `getNotificationRoles` in `notificationController.js`.
 */
export const getEligibleUserRolesForNotificationRole = (notificationRole) => {
  switch (notificationRole) {
    case "admin":
      return ["admin", "manager"];
    case "leader":
      return ["leader", "team_lead", "tech_lead"];
    case "manager":
    case "hr":
    case "team_lead":
    case "tech_lead":
    case "employee":
      return [notificationRole];
    default:
      return [];
  }
};

/**
 * Resolves unique active FCM device tokens for a notification without sending
 * to unrelated users.
 */
export const resolveTargetDeviceTokens = async (
  notification,
  deps = {}
) => {
  const DeviceTokenModel = deps.DeviceTokenModel || DeviceToken;
  const UserModel = deps.UserModel || User;

  let tokenDocs = [];

  if (notification?.recipient) {
    tokenDocs = await DeviceTokenModel.find({
      user: notification.recipient,
      isActive: true,
    }).select("token");
  } else if (notification?.role) {
    const eligibleRoles = getEligibleUserRolesForNotificationRole(
      notification.role
    );
    if (eligibleRoles.length === 0) {
      return [];
    }

    const users = await UserModel.find({
      role: { $in: eligibleRoles },
      isActive: { $ne: false },
    }).select("_id");

    const userIds = (Array.isArray(users) ? users : [])
      .map((u) => u?._id)
      .filter(Boolean);

    if (userIds.length === 0) {
      return [];
    }

    tokenDocs = await DeviceTokenModel.find({
      user: { $in: userIds },
      isActive: true,
    }).select("token");
  }

  return Array.from(
    new Set(
      (Array.isArray(tokenDocs) ? tokenDocs : [])
        .map((doc) => (typeof doc?.token === "string" ? doc.token.trim() : ""))
        .filter(Boolean)
    )
  );
};

export const buildFcmPayloadData = (notification) => {
  const data = {
    notificationId: notification?._id ? String(notification._id) : "",
    role: notification?.role ? String(notification.role) : "",
    timestamp: notification?.timestamp
      ? new Date(notification.timestamp).toISOString()
      : new Date().toISOString(),
  };

  if (notification?.recipient) {
    data.recipient = String(notification.recipient);
  }
  if (notification?.relatedUser) {
    data.relatedUser = String(notification.relatedUser);
  }
  if (
    Array.isArray(notification?.documentTypes) &&
    notification.documentTypes.length > 0
  ) {
    data.documentTypes = notification.documentTypes.map(String).join(",");
  }

  return data;
};

/**
 * Non-blocking, failure-isolated FCM multicast dispatch for a saved Notification.
 */
export const dispatchPushForNotification = async (
  notification,
  deps = {}
) => {
  try {
    const getMessagingFn = deps.getMessagingFn || getFirebaseMessaging;
    const DeviceTokenModel = deps.DeviceTokenModel || DeviceToken;

    const messaging = getMessagingFn();
    if (!messaging) {
      return { skipped: true, reason: "firebase_not_configured", sentCount: 0 };
    }

    const tokens = await resolveTargetDeviceTokens(notification, deps);
    if (tokens.length === 0) {
      return { skipped: true, reason: "no_active_tokens", sentCount: 0 };
    }

    const title = "Qirotec HRMS";
    const body = String(notification?.message || "You have a new notification");
    const data = buildFcmPayloadData(notification);

    let sentCount = 0;
    const permanentlyInvalidTokens = [];

    for (let i = 0; i < tokens.length; i += FCM_BATCH_LIMIT) {
      const chunk = tokens.slice(i, i + FCM_BATCH_LIMIT);
      const response = await messaging.sendEachForMulticast({
        tokens: chunk,
        notification: { title, body },
        data,
        android: {
          priority: "high",
          notification: {
            channelId: "qirotec_hrms_default",
          },
        },
      });

      sentCount += Number(response?.successCount || 0);
      const responses = Array.isArray(response?.responses)
        ? response.responses
        : [];
      responses.forEach((item, idx) => {
        const code = item?.error?.code;
        if (!item?.success && code && PERMANENT_TOKEN_ERROR_CODES.has(code)) {
          permanentlyInvalidTokens.push(chunk[idx]);
        }
      });
    }

    if (permanentlyInvalidTokens.length > 0) {
      await DeviceTokenModel.updateMany(
        { token: { $in: permanentlyInvalidTokens } },
        { $set: { isActive: false } }
      );
    }

    return {
      skipped: false,
      sentCount,
      invalidatedCount: permanentlyInvalidTokens.length,
    };
  } catch (error) {
    console.error("FCM push dispatch failed:", error.message);
    return {
      skipped: false,
      error: error.message,
      sentCount: 0,
    };
  }
};
