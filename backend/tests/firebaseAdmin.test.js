import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import test from "node:test";
import {
  getFirebaseApp,
  getFirebaseMessaging,
  initializeFirebaseAdmin,
  resetFirebaseAdminCacheForTests,
} from "../config/firebaseAdmin.js";

test("initializeFirebaseAdmin returns null gracefully when FIREBASE_SERVICE_ACCOUNT_PATH is unset", () => {
  const prevPath = process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  delete process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  resetFirebaseAdminCacheForTests();

  try {
    const app = initializeFirebaseAdmin({ serviceAccountPath: "" });
    assert.equal(app, null);
    assert.equal(getFirebaseApp(), null);
    assert.equal(getFirebaseMessaging(), null);
  } finally {
    resetFirebaseAdminCacheForTests();
    if (prevPath !== undefined) {
      process.env.FIREBASE_SERVICE_ACCOUNT_PATH = prevPath;
    }
  }
});

test("initializeFirebaseAdmin throws a clear error when FIREBASE_SERVICE_ACCOUNT_PATH points to a missing file", () => {
  resetFirebaseAdminCacheForTests();
  const missingPath = path.join(os.tmpdir(), `non-existent-fb-${Date.now()}.json`);

  assert.throws(
    () => initializeFirebaseAdmin({ serviceAccountPath: missingPath }),
    /service account file not found/i
  );
});

test("initializeFirebaseAdmin throws a clear error on malformed JSON without exposing secrets", () => {
  resetFirebaseAdminCacheForTests();
  const tempFile = path.join(os.tmpdir(), `bad-fb-${Date.now()}.json`);
  fs.writeFileSync(tempFile, "{ invalid json", "utf8");

  try {
    assert.throws(
      () => initializeFirebaseAdmin({ serviceAccountPath: tempFile }),
      /Failed to load Firebase Admin service account JSON/i
    );
  } finally {
    fs.unlinkSync(tempFile);
    resetFirebaseAdminCacheForTests();
  }
});

test("initializeFirebaseAdmin initializes once and reuses the singleton instance", () => {
  resetFirebaseAdminCacheForTests();
  const tempFile = path.join(os.tmpdir(), `dummy-fb-${Date.now()}.json`);
  fs.writeFileSync(
    tempFile,
    JSON.stringify({
      type: "service_account",
      project_id: "demo-project",
      client_email: "firebase-adminsdk@demo-project.iam.gserviceaccount.com",
      private_key: "-----BEGIN PRIVATE KEY-----\nDUMMY\n-----END PRIVATE KEY-----\n",
    }),
    "utf8"
  );

  const fakeApp = { name: "[DEFAULT]" };
  let initCalls = 0;

  const opts = {
    serviceAccountPath: tempFile,
    getAppsFn: () => [],
    certFn: (creds) => ({ projectId: creds.project_id }),
    initializeAppFn: () => {
      initCalls += 1;
      return fakeApp;
    },
  };

  try {
    const first = initializeFirebaseAdmin(opts);
    const second = initializeFirebaseAdmin(opts);
    assert.equal(first, fakeApp);
    assert.equal(second, fakeApp);
    assert.equal(initCalls, 1);
  } finally {
    fs.unlinkSync(tempFile);
    resetFirebaseAdminCacheForTests();
  }
});
