import assert from "node:assert/strict";
import test from "node:test";
import Leave from "../models/Leave.js";
import User from "../models/User.js";
import { getDashboard } from "../controllers/hrController.js";

test("HR dashboard returns employee, leave, and profile verification counts", async () => {
  const originalUserCountDocuments = User.countDocuments;
  const originalLeaveFind = Leave.find;
  const pendingLeaves = [
    { user: { role: "employee" } },
    { user: { role: "leader" } },
    { user: { role: "team_lead" } },
    { user: { role: "tech_lead" } },
    { user: { role: "hr" } },
    { user: { role: "manager" } },
    { user: { role: "admin" } },
    { user: { _id: "hr-1", role: "hr" } },
  ];
  User.countDocuments = async (query) => {
    if (query.role === "employee" && !query.department) return 18;
    if (query.role === "employee" && query.department === "Technical") return 11;
    if (query.role === "employee" && query.department === "Sales") return 7;
    if (query.role?.$in && query.profileVerified?.$ne === true && query.$or?.length) return 3;
    assert.fail(`Unexpected user count query: ${JSON.stringify(query)}`);
  };
  Leave.find = (query) => {
    assert.deepEqual(query, { status: "Pending", user: { $ne: "hr-1" } });
    return {
      populate: async () => pendingLeaves.filter((leave) => leave.user._id !== "hr-1"),
    };
  };
  const response = {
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
  };

  try {
    await getDashboard({ user: { _id: "hr-1", name: "HR User" } }, response);
  } finally {
    User.countDocuments = originalUserCountDocuments;
    Leave.find = originalLeaveFind;
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, {
    userName: "HR User",
    employeesCount: 18,
    technicalEmployeesCount: 11,
    salesEmployeesCount: 7,
    pendingLeaveRequestsCount: 6,
    pendingProfileVerificationCount: 3,
  });
});
