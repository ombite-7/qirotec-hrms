import fs from "node:fs";
import path from "node:path";
import { cert, getApps, initializeApp } from "firebase-admin/app";
import { getMessaging } from "firebase-admin/messaging";

let cachedApp = null;

/**
 * Initializes and returns the singleton Firebase Admin app using
 * `FIREBASE_SERVICE_ACCOUNT_PATH`.
 *
 * - Returns `null` when `FIREBASE_SERVICE_ACCOUNT_PATH` is not configured
 *   (allowing unit tests and non-FCM environments to run safely).
 * - Throws a clear configuration error without exposing file contents when a
 *   path is explicitly configured but invalid or unreadable.
 */
export const initializeFirebaseAdmin = (options = {}) => {
  const getAppsFn = options.getAppsFn || getApps;
  const initializeAppFn = options.initializeAppFn || initializeApp;
  const certFn = options.certFn || cert;

  if (cachedApp) {
    return cachedApp;
  }

  const existingApps = getAppsFn();
  if (existingApps.length > 0) {
    cachedApp = existingApps[0];
    return cachedApp;
  }

  const rawPath =
    options.serviceAccountPath !== undefined
      ? options.serviceAccountPath
      : process.env.FIREBASE_SERVICE_ACCOUNT_PATH;
  const trimmedPath = typeof rawPath === "string" ? rawPath.trim() : "";

  if (!trimmedPath) {
    return null;
  }

  const resolvedPath = path.resolve(trimmedPath);
  if (!fs.existsSync(resolvedPath)) {
    throw new Error(
      `Firebase Admin service account file not found at FIREBASE_SERVICE_ACCOUNT_PATH (${resolvedPath}).`
    );
  }

  let parsedCredentials;
  try {
    const fileContent = fs.readFileSync(resolvedPath, "utf8");
    parsedCredentials = JSON.parse(fileContent);
  } catch (error) {
    throw new Error(
      `Failed to load Firebase Admin service account JSON from FIREBASE_SERVICE_ACCOUNT_PATH: ${error.message}`
    );
  }

  if (
    !parsedCredentials ||
    typeof parsedCredentials !== "object" ||
    !parsedCredentials.project_id ||
    !parsedCredentials.client_email ||
    !parsedCredentials.private_key
  ) {
    throw new Error(
      "Firebase Admin service account JSON is missing required fields (project_id, client_email, private_key)."
    );
  }

  cachedApp = initializeAppFn({
    credential: certFn(parsedCredentials),
  });

  return cachedApp;
};

export const getFirebaseApp = () => initializeFirebaseAdmin();

export const getFirebaseMessaging = () => {
  const app = initializeFirebaseAdmin();
  return app ? getMessaging(app) : null;
};

export const resetFirebaseAdminCacheForTests = () => {
  cachedApp = null;
};
