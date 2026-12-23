import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import DeviceToken from "../models/DeviceToken.js";
import notificationRoutes from "../routes/notificationRoutes.js";
import { protect } from "../middleware/authMiddleware.js";
import {
  registerDeviceToken,
  unregisterDeviceToken,
} from "../controllers/notificationController.js";

const createResponse = () => ({
  statusCode: null,
  body: null,
  status(code) {
    this.statusCode = code;
    return this;
  },
  json(body) {
    this.body = body;
    return this;
  },
});

test("notificationRoutes mounts POST and DELETE /device-token behind protect middleware", () => {
  const deviceLayers = notificationRoutes.stack.filter(
    (layer) => layer.route && layer.route.path === "/device-token"
  );
  assert.equal(deviceLayers.length, 2);

  const postLayer = deviceLayers.find((layer) => layer.route.methods.post);
  const deleteLayer = deviceLayers.find((layer) => layer.route.methods.delete);
  assert.ok(postLayer, "Expected POST /device-token route");
  assert.ok(deleteLayer, "Expected DELETE /device-token route");
  assert.equal(postLayer.route.stack[0].handle, protect);
  assert.equal(postLayer.route.stack[1].handle, registerDeviceToken);
  assert.equal(deleteLayer.route.stack[0].handle, protect);
  assert.equal(deleteLayer.route.stack[1].handle, unregisterDeviceToken);
});

test("registerDeviceToken rejects unauthenticated requests with 401", async () => {
  const req = { body: { token: "fcm-token-1", platform: "android" } };
  const res = createResponse();

  await registerDeviceToken(req, res);

  assert.equal(res.statusCode, 401);
  assert.equal(res.body.message, "Not authorized");
});

test("registerDeviceToken validates token and platform inputs", async () => {
  const userId = new mongoose.Types.ObjectId();

  const missingTokenRes = createResponse();
  await registerDeviceToken(
    { user: { _id: userId }, body: { token: "   ", platform: "android" } },
    missingTokenRes
  );
  assert.equal(missingTokenRes.statusCode, 400);

  const invalidPlatformRes = createResponse();
  await registerDeviceToken(
    { user: { _id: userId }, body: { token: "fcm-token-1", platform: "web" } },
    invalidPlatformRes
  );
  assert.equal(invalidPlatformRes.statusCode, 400);
});

test("registerDeviceToken derives user from req.user._id, supports multiple devices, and reassigns tokens across users", async () => {
  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();
  const forgedUser = new mongoose.Types.ObjectId();
  const store = new Map();
  const originalFindOneAndUpdate = DeviceToken.findOneAndUpdate;

  DeviceToken.findOneAndUpdate = async (filter, update) => {
    const existing = store.get(filter.token) || { _id: new mongoose.Types.ObjectId() };
    const next = {
      ...existing,
      ...update.$set,
      token: filter.token,
    };
    store.set(filter.token, next);
    return next;
  };

  try {
    // Device 1 for User A (forged body.userId must be ignored)
    const resA1 = createResponse();
    await registerDeviceToken(
      {
        user: { _id: userA },
        body: { token: "token-device-1", platform: "Android", userId: forgedUser },
      },
      resA1
    );
    assert.equal(resA1.statusCode, 200);
    assert.equal(String(store.get("token-device-1").user), String(userA));
    assert.equal(store.get("token-device-1").platform, "android");
    assert.equal(store.get("token-device-1").isActive, true);

    // Device 2 for User A (multiple devices per user)
    const resA2 = createResponse();
    await registerDeviceToken(
      {
        user: { _id: userA },
        body: { token: "token-device-2", platform: "ios" },
      },
      resA2
    );
    assert.equal(resA2.statusCode, 200);
    assert.equal(store.size, 2);
    assert.equal(String(store.get("token-device-2").user), String(userA));

    // User B logs in on Device 1 -> token-device-1 reassigned to User B
    const resB1 = createResponse();
    await registerDeviceToken(
      {
        user: { _id: userB },
        body: { token: "token-device-1", platform: "android" },
      },
      resB1
    );
    assert.equal(resB1.statusCode, 200);
    assert.equal(String(store.get("token-device-1").user), String(userB));
    assert.equal(store.get("token-device-1").isActive, true);
  } finally {
    DeviceToken.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test("registerDeviceToken retries safely on concurrent duplicate-key error (11000)", async () => {
  const userId = new mongoose.Types.ObjectId();
  const originalFindOneAndUpdate = DeviceToken.findOneAndUpdate;
  let calls = 0;

  DeviceToken.findOneAndUpdate = async (filter, update) => {
    calls += 1;
    if (calls === 1) {
      const err = new Error("E11000 duplicate key error");
      err.code = 11000;
      throw err;
    }
    return {
      _id: new mongoose.Types.ObjectId(),
      token: filter.token,
      ...update.$set,
    };
  };

  try {
    const res = createResponse();
    await registerDeviceToken(
      { user: { _id: userId }, body: { token: "race-token", platform: "android" } },
      res
    );
    assert.equal(calls, 2);
    assert.equal(res.statusCode, 200);
    assert.equal(res.body.deviceToken.token, "race-token");
  } finally {
    DeviceToken.findOneAndUpdate = originalFindOneAndUpdate;
  }
});

test("unregisterDeviceToken deactivates only matching token owned by authenticated user", async () => {
  const userA = new mongoose.Types.ObjectId();
  const userB = new mongoose.Types.ObjectId();
  const store = new Map([
    ["token-1", { _id: new mongoose.Types.ObjectId(), user: userA, token: "token-1", isActive: true }],
  ]);
  const originalFindOneAndUpdate = DeviceToken.findOneAndUpdate;

  DeviceToken.findOneAndUpdate = async (filter, update) => {
    const existing = store.get(filter.token);
    if (!existing || String(existing.user) !== String(filter.user)) {
      return null;
    }
    const next = { ...existing, ...update.$set };
    store.set(filter.token, next);
    return next;
  };

  try {
    // Missing auth -> 401
    const unauthRes = createResponse();
    await unregisterDeviceToken({ body: { token: "token-1" } }, unauthRes);
    assert.equal(unauthRes.statusCode, 401);

    // Missing token -> 400
    const badRes = createResponse();
    await unregisterDeviceToken({ user: { _id: userA }, body: {} }, badRes);
    assert.equal(badRes.statusCode, 400);

    // User B cannot deactivate User A's token
    const otherUserRes = createResponse();
    await unregisterDeviceToken(
      { user: { _id: userB }, body: { token: "token-1" } },
      otherUserRes
    );
    assert.equal(otherUserRes.statusCode, 200);
    assert.equal(otherUserRes.body.unregistered, false);
    assert.equal(store.get("token-1").isActive, true);

    // User A deactivates their own token
    const ownerRes = createResponse();
    await unregisterDeviceToken(
      { user: { _id: userA }, body: { token: "token-1" } },
      ownerRes
    );
    assert.equal(ownerRes.statusCode, 200);
    assert.equal(ownerRes.body.unregistered, true);
    assert.equal(store.get("token-1").isActive, false);
  } finally {
    DeviceToken.findOneAndUpdate = originalFindOneAndUpdate;
  }
});
