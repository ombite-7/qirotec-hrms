import assert from "node:assert/strict";
import test from "node:test";
import DailyWorkLog from "../models/DailyWorkLog.js";
import { getDailyWorkLogsAdmin } from "../controllers/adminController.js";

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

test("work log read endpoint returns logs for all employees when no employee filter is selected", async () => {
  const originalFind = DailyWorkLog.find;
  const logs = [
    { _id: "log-1", user: { name: "Employee One" }, entries: [{ activity: "Planning" }] },
    { _id: "log-2", user: { name: "Employee Two" }, entries: [{ activity: "Development" }] },
  ];
  let populateCount = 0;
  DailyWorkLog.find = (query) => {
    assert.deepEqual(query, { date: "2026-12-09" });
    return {
      populate() {
        populateCount += 1;
        return populateCount === 3 ? Promise.resolve(logs) : this;
      },
    };
  };
  const response = createResponse();

  try {
    await getDailyWorkLogsAdmin({ query: { date: "2026-12-09" } }, response);
  } finally {
    DailyWorkLog.find = originalFind;
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, logs);
});
