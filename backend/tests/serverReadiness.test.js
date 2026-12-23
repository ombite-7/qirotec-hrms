import assert from "node:assert/strict";
import test from "node:test";
import {
  createGracefulShutdown,
  createHealthHandler,
  createOriginChecker,
} from "../server.js";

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

test("createOriginChecker blocks localhost in production while allowing configured CLIENT_URLS", () => {
  const isAllowed = createOriginChecker({
    allowedOrigins: ["https://hrms.qirotec.com"],
    isProduction: true,
  });

  assert.equal(isAllowed(undefined), true);
  assert.equal(isAllowed("https://hrms.qirotec.com"), true);
  assert.equal(isAllowed("https://hrms.qirotec.com/"), true);
  assert.equal(isAllowed("http://localhost:5173"), false);
  assert.equal(isAllowed("http://localhost:3000"), false);
  assert.equal(isAllowed("https://evil.example.com"), false);
});

test("createOriginChecker allows localhost outside production", () => {
  const isAllowed = createOriginChecker({
    allowedOrigins: ["https://hrms.qirotec.com"],
    isProduction: false,
  });

  assert.equal(isAllowed("http://localhost:5173"), true);
  assert.equal(isAllowed("http://localhost:3000"), true);
  assert.equal(isAllowed("https://hrms.qirotec.com"), true);
  assert.equal(isAllowed("https://evil.example.com"), false);
});

test("createHealthHandler returns 200 when DB is connected and 503 when disconnected", () => {
  const handlerOk = createHealthHandler({ readyState: 1 });
  const resOk = createResponse();
  handlerOk({}, resOk);
  assert.equal(resOk.statusCode, 200);
  assert.equal(resOk.body.status, "OK");
  assert.equal(resOk.body.message, "Server is running");
  assert.equal(resOk.body.databaseReadyState, 1);

  const handlerDown = createHealthHandler({ readyState: 0 });
  const resDown = createResponse();
  handlerDown({}, resDown);
  assert.equal(resDown.statusCode, 503);
  assert.equal(resDown.body.status, "ERROR");
  assert.equal(resDown.body.message, "Database disconnected");
  assert.equal(resDown.body.databaseReadyState, 0);
});

test("createGracefulShutdown is idempotent and closes HTTP, Socket.IO, and Mongoose cleanly", async () => {
  let httpCloses = 0;
  let socketCloses = 0;
  let dbCloses = 0;

  const shutdown = createGracefulShutdown({
    httpServer: {
      listening: true,
      close(cb) {
        httpCloses += 1;
        cb();
      },
    },
    socketServer: {
      close(cb) {
        socketCloses += 1;
        cb();
      },
    },
    dbConnection: {
      readyState: 1,
      async close() {
        dbCloses += 1;
      },
    },
    timeoutMs: 1000,
  });

  await Promise.all([shutdown("SIGTERM"), shutdown("SIGINT")]);

  assert.equal(httpCloses, 1);
  assert.equal(socketCloses, 1);
  assert.equal(dbCloses, 1);
});
