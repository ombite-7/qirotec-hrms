import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import Notification from "../models/Notification.js";
import { createNotification } from "../controllers/notificationController.js";
import {
  buildFcmPayloadData,
  dispatchPushForNotification,
  getEligibleUserRolesForNotificationRole,
  resolveTargetDeviceTokens,
} from "../utils/fcmPush.js";

test("getEligibleUserRolesForNotificationRole covers all six roles and legacy leader/admin mappings", () => {
  assert.deepEqual(getEligibleUserRolesForNotificationRole("employee"), ["employee"]);
  assert.deepEqual(getEligibleUserRolesForNotificationRole("team_lead"), ["team_lead"]);
  assert.deepEqual(getEligibleUserRolesForNotificationRole("tech_lead"), ["tech_lead"]);
  assert.deepEqual(getEligibleUserRolesForNotificationRole("hr"), ["hr"]);
  assert.deepEqual(getEligibleUserRolesForNotificationRole("manager"), ["manager"]);
  assert.deepEqual(getEligibleUserRolesForNotificationRole("admin"), ["admin", "manager"]);
  assert.deepEqual(getEligibleUserRolesForNotificationRole("leader"), ["leader", "team_lead", "tech_lead"]);
});

test("resolveTargetDeviceTokens targets explicit recipient only and deduplicates tokens", async () => {
  const recipientId = new mongoose.Types.ObjectId();
  const capturedQueries = [];

  const DeviceTokenModel = {
    find: (query) => {
      capturedQueries.push(query);
      return {
        select: async () => [
          { token: "tok-device-1" },
          { token: "tok-device-2" },
          { token: "tok-device-1" },
        ],
      };
    },
  };

  const tokens = await resolveTargetDeviceTokens(
    { recipient: recipientId, role: "employee" },
    { DeviceTokenModel }
  );

  assert.equal(capturedQueries.length, 1);
  assert.deepEqual(capturedQueries[0], { user: recipientId, isActive: true });
  assert.deepEqual(tokens, ["tok-device-1", "tok-device-2"]);
});

test("resolveTargetDeviceTokens fans out role-based notifications to eligible active users only", async () => {
  const u1 = new mongoose.Types.ObjectId();
  const u2 = new mongoose.Types.ObjectId();
  let userQuery = null;
  let tokenQuery = null;

  const UserModel = {
    find: (query) => {
      userQuery = query;
      return { select: async () => [{ _id: u1 }, { _id: u2 }] };
    },
  };
  const DeviceTokenModel = {
    find: (query) => {
      tokenQuery = query;
      return { select: async () => [{ token: "tok-admin" }, { token: "tok-manager" }] };
    },
  };

  const tokens = await resolveTargetDeviceTokens(
    { role: "admin" },
    { UserModel, DeviceTokenModel }
  );

  assert.deepEqual(userQuery, {
    role: { $in: ["admin", "manager"] },
    isActive: { $ne: false },
  });
  assert.deepEqual(tokenQuery, {
    user: { $in: [u1, u2] },
    isActive: true,
  });
  assert.deepEqual(tokens, ["tok-admin", "tok-manager"]);
});

test("dispatchPushForNotification batches over 500 tokens and cleans up only permanently invalid tokens", async () => {
  const recipientId = new mongoose.Types.ObjectId();
  const allTokens = Array.from({ length: 502 }, (_, idx) => ({
    token: `tok-${idx}`,
  }));
  const sentBatches = [];
  const invalidatedPayloads = [];

  const DeviceTokenModel = {
    find: () => ({ select: async () => allTokens }),
    updateMany: async (filter, update) => {
      invalidatedPayloads.push({ filter, update });
      return { modifiedCount: filter.token.$in.length };
    },
  };

  const fakeMessaging = {
    sendEachForMulticast: async (message) => {
      sentBatches.push(message);
      if (sentBatches.length === 1) {
        return {
          successCount: 498,
          responses: message.tokens.map((_, idx) => {
            if (idx === 0) {
              return { success: false, error: { code: "messaging/registration-token-not-registered" } };
            }
            if (idx === 1) {
              return { success: false, error: { code: "messaging/internal-error" } };
            }
            return { success: true };
          }),
        };
      }
      return {
        successCount: 1,
        responses: [
          { success: true },
          { success: false, error: { code: "messaging/invalid-registration-token" } },
        ],
      };
    },
  };

  const notification = {
    _id: new mongoose.Types.ObjectId(),
    message: "Leave approved",
    role: "employee",
    recipient: recipientId,
    relatedUser: recipientId,
    documentTypes: ["panCard"],
    timestamp: new Date("2026-12-23T07:00:00.000Z"),
  };

  const result = await dispatchPushForNotification(notification, {
    getMessagingFn: () => fakeMessaging,
    DeviceTokenModel,
  });

  assert.equal(sentBatches.length, 2);
  assert.equal(sentBatches[0].tokens.length, 500);
  assert.equal(sentBatches[1].tokens.length, 2);
  assert.equal(sentBatches[0].notification.body, "Leave approved");
  assert.deepEqual(sentBatches[0].data, buildFcmPayloadData(notification));
  assert.equal(result.invalidatedCount, 2);
  assert.deepEqual(invalidatedPayloads[0].filter, {
    token: { $in: ["tok-0", "tok-501"] },
  });
  assert.deepEqual(invalidatedPayloads[0].update, { $set: { isActive: false } });
});

test("dispatchPushForNotification handles missing Firebase credentials and send failures gracefully", async () => {
  const skipped = await dispatchPushForNotification(
    { _id: new mongoose.Types.ObjectId(), message: "Hello", role: "employee" },
    { getMessagingFn: () => null }
  );
  assert.deepEqual(skipped, {
    skipped: true,
    reason: "firebase_not_configured",
    sentCount: 0,
  });

  const failed = await dispatchPushForNotification(
    { _id: new mongoose.Types.ObjectId(), message: "Hello", role: "employee" },
    {
      getMessagingFn: () => ({
        sendEachForMulticast: async () => {
          throw new Error("FCM network timeout");
        },
      }),
      DeviceTokenModel: {
        find: () => ({ select: async () => [{ token: "tok-1" }] }),
      },
      UserModel: {
        find: () => ({ select: async () => [{ _id: new mongoose.Types.ObjectId() }] }),
      },
    }
  );
  assert.equal(failed.error, "FCM network timeout");
  assert.equal(failed.sentCount, 0);
});

test("createNotification preserves DB save and Socket.IO emission even when Firebase is unconfigured", async () => {
  const originalSave = Notification.prototype.save;
  const originalIo = global.io;
  const emitted = [];
  const recipientId = new mongoose.Types.ObjectId();
  const triggeredBy = new mongoose.Types.ObjectId();

  Notification.prototype.save = async function () {
    return this;
  };
  global.io = {
    to(room) {
      return {
        emit(event, payload) {
          emitted.push({ room, event, payload });
        },
      };
    },
  };

  const prevPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_PATH;

  try {
    const saved = await createNotification({
      message: "New task assigned",
      role: "employee",
      triggeredBy,
      recipient: recipientId,
    });

    assert.equal(saved.message, "New task assigned");
    assert.equal(emitted.length, 1);
    assert.equal(emitted[0].room, `user:${recipientId.toString()}`);
    assert.equal(emitted[0].event, "new-notification");
  } finally {
    Notification.prototype.save = originalSave;
    global.io = originalIo;
    if (prevPath !== undefined) {
      process.env.FIREBASE_SERVICE_ACCOUNT_PATH = prevPath;
    }
  }
});
