import assert from "node:assert/strict";
import test from "node:test";
import DailyWorkLog from "../models/DailyWorkLog.js";
import Team from "../models/Team.js";
import { getLeaderDailyWorkLogs } from "../controllers/leaderController.js";

const leaderId = "507f1f77bcf86cd799439010";
const employeeId = "507f1f77bcf86cd799439011";
const unrelatedEmployeeId = "507f1f77bcf86cd799439012";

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

const stubTeams = (members) => (query) => {
  assert.deepEqual(query, { leader: leaderId });
  return {
    select(fields) {
      assert.equal(fields, "members");
      return this;
    },
    populate(path, fields) {
      assert.equal(path, "members");
      assert.equal(fields, "_id role");
      return Promise.resolve([{ members }]);
    },
  };
};

test("Leader work log list includes only employee members of their teams", async () => {
  const originalTeamFind = Team.find;
  const originalLogFind = DailyWorkLog.find;
  const logs = [{ _id: "log-1", user: { name: "Team Employee" }, entries: [] }];
  let populateIndex = 0;
  Team.find = stubTeams([
    { _id: employeeId, role: "employee" },
    { _id: leaderId, role: "leader" },
    { _id: employeeId, role: "employee" },
  ]);
  DailyWorkLog.find = (query) => {
    assert.deepEqual(query, {
      user: { $in: [employeeId] },
      date: "2026-12-10",
    });
    return {
      populate() {
        populateIndex += 1;
        return populateIndex === 3 ? Promise.resolve(logs) : this;
      },
    };
  };
  const response = createResponse();

  try {
    await getLeaderDailyWorkLogs(
      { user: { _id: leaderId }, query: { date: "2026-12-10" } },
      response
    );
  } finally {
    Team.find = originalTeamFind;
    DailyWorkLog.find = originalLogFind;
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, logs);
});

test("Leader cannot query work logs for employees outside their teams", async () => {
  const originalTeamFind = Team.find;
  const originalLogFind = DailyWorkLog.find;
  Team.find = stubTeams([{ _id: employeeId, role: "employee" }]);
  DailyWorkLog.find = () => assert.fail("Out-of-team logs must not be queried");
  const response = createResponse();

  try {
    await getLeaderDailyWorkLogs(
      {
        user: { _id: leaderId },
        query: { date: "2026-12-10", userId: unrelatedEmployeeId },
      },
      response
    );
  } finally {
    Team.find = originalTeamFind;
    DailyWorkLog.find = originalLogFind;
  }

  assert.equal(response.statusCode, 403);
  assert.deepEqual(response.body, { message: "Employee is not part of your teams" });
});
