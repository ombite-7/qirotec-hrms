import assert from "node:assert/strict";
import test from "node:test";
import Leave from "../models/Leave.js";
import Notification from "../models/Notification.js";
import User from "../models/User.js";
import {
  applyLeave,
  getAllLeaves,
  getMyLeaves,
  updateLeaveStatus,
  updateMyLeave,
} from "../controllers/hrController.js";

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

test("HR can apply for a personal leave with a selected type", async () => {
  const originalCreate = Leave.create;
  const originalNotificationSave = Notification.prototype.save;
  let createdLeave;
  Leave.create = async (data) => {
    createdLeave = data;
    return { _id: "leave-1", ...data };
  };
  Notification.prototype.save = async function save() { return this; };
  const response = createResponse();

  try {
    await applyLeave({
      user: { _id: "hr-1", name: "HR User" },
      body: {
        leaveType: "Sick",
        reason: "Medical appointment",
        fromDate: "2026-12-10",
        toDate: "2026-12-10",
      },
    }, response);
  } finally {
    Leave.create = originalCreate;
    Notification.prototype.save = originalNotificationSave;
  }

  assert.equal(response.statusCode, 201);
  assert.equal(createdLeave.user, "hr-1");
  assert.equal(createdLeave.leaveType, "Sick");
  assert.equal(response.body.leaveType, "Sick");
});

test("HR leave balance counts approved half-days and preserves a zero allowance", async () => {
  const originalFind = Leave.find;
  const originalFindById = User.findById;
  const year = new Date().getFullYear();
  const personalLeaves = [
    { status: "Approved", fromDate: new Date(year, 0, 10), toDate: new Date(year, 0, 10), halfDay: true },
    { status: "Approved", fromDate: new Date(year, 0, 11), toDate: new Date(year, 0, 12), halfDay: false },
    { status: "Pending", fromDate: new Date(year, 0, 13), toDate: new Date(year, 0, 13), halfDay: false },
  ];
  Leave.find = (query) => {
    assert.deepEqual(query, { user: "hr-1" });
    return { sort: async () => personalLeaves };
  };
  User.findById = () => ({ select: async () => ({ leaveAllowance: 0 }) });
  const response = createResponse();

  try {
    await getMyLeaves({ user: { _id: "hr-1" } }, response);
  } finally {
    Leave.find = originalFind;
    User.findById = originalFindById;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(response.body.leaveAllowance, 0);
  assert.equal(response.body.approvedUsedDays, 2.5);
  assert.equal(response.body.paidUsedDays, 0);
  assert.equal(response.body.unpaidUsedDays, 2.5);
});

test("HR leave list includes employee, all lead roles, other HR, and manager leaves while excluding admin and self", async () => {
  const originalFind = Leave.find;
  const list = [
    { _id: "employee-leave", user: { role: "employee", name: "Employee" } },
    { _id: "leader-leave", user: { role: "leader", name: "Leader" } },
    { _id: "team-lead-leave", user: { role: "team_lead", name: "Team Lead" } },
    { _id: "tech-lead-leave", user: { role: "tech_lead", name: "Tech Lead" } },
    { _id: "hr-leave", user: { role: "hr", name: "Other HR" } },
    { _id: "manager-leave", user: { role: "manager", name: "Manager" } },
    { _id: "admin-leave", user: { role: "admin", name: "Admin" } },
    { _id: "self-leave", user: { _id: "hr-1", role: "hr", name: "Current HR" } },
  ];
  let populateArgs;
  Leave.find = (query) => {
    assert.deepEqual(query, { user: { $ne: "hr-1" } });
    return {
      populate(...args) {
        populateArgs = args;
        return this;
      },
      sort: async () => list.filter((leave) => leave.user?._id !== "hr-1"),
    };
  };
  const response = createResponse();

  try {
    await getAllLeaves({ user: { _id: "hr-1" } }, response);
  } finally {
    Leave.find = originalFind;
  }

  assert.deepEqual(populateArgs, ["user", "name role department position"]);
  assert.deepEqual(
    response.body.map((leave) => leave._id),
    ["employee-leave", "leader-leave", "team-lead-leave", "tech-lead-leave", "hr-leave", "manager-leave"],
  );
});

test("HR cannot approve their own leave request", async () => {
  const originalFindById = Leave.findById;
  const leave = {
    user: { _id: "hr-1", role: "hr" },
    status: "Pending",
    save: async () => assert.fail("Own leave must not be changed"),
  };
  Leave.findById = () => ({ populate: async () => leave });
  const response = createResponse();

  try {
    await updateLeaveStatus({
      user: { _id: "hr-1" },
      params: { id: "leave-1" },
      body: { status: "Approved" },
    }, response);
  } finally {
    Leave.findById = originalFindById;
  }

  assert.equal(response.statusCode, 403);
  assert.equal(leave.status, "Pending");
});

test("HR cannot approve or reject an admin leave request", async () => {
  const originalFindById = Leave.findById;
  const leave = {
    user: { _id: "admin-1", role: "admin" },
    status: "Pending",
    save: async () => assert.fail("Admin leave must not be changed by HR"),
  };
  Leave.findById = () => ({ populate: async () => leave });
  const response = createResponse();

  try {
    await updateLeaveStatus({
      user: { _id: "hr-1" },
      params: { id: "admin-leave" },
      body: { status: "Approved" },
    }, response);
  } finally {
    Leave.findById = originalFindById;
  }

  assert.equal(response.statusCode, 403);
  assert.equal(leave.status, "Pending");
});

test("HR can approve or reject employee, lead, other HR, and manager leaves with remarks", async () => {
  const originalFindById = Leave.findById;
  const originalNotificationSave = Notification.prototype.save;
  let savedCount = 0;
  Notification.prototype.save = async function save() { return this; };

  try {
    for (const [role, nextStatus] of [
      ["employee", "Approved"],
      ["leader", "Approved"],
      ["team_lead", "Approved"],
      ["tech_lead", "Approved"],
      ["hr", "Rejected"],
      ["manager", "Approved"],
    ]) {
      const leave = {
        user: { _id: `${role}-2`, role, name: `${role} user` },
        status: "Pending",
        approvalRemarks: "",
        fromDate: new Date("2026-12-10"),
        toDate: new Date("2026-12-10"),
        save: async function save() {
          savedCount += 1;
          return this;
        },
      };
      Leave.findById = () => ({ populate: async () => leave });
      const response = createResponse();

      await updateLeaveStatus({
        user: { _id: "hr-1" },
        params: { id: `${role}-leave` },
        body: { status: nextStatus, remarks: `Reviewed for ${role}.` },
      }, response);

      assert.equal(response.statusCode, 200);
      assert.equal(leave.status, nextStatus);
      assert.equal(leave.approvalRemarks, `Reviewed for ${role}.`);
    }
  } finally {
    Leave.findById = originalFindById;
    Notification.prototype.save = originalNotificationSave;
  }

  assert.equal(savedCount, 6);
});

test("HR can cancel only their own pending leave request", async () => {
  const originalFindById = Leave.findById;
  const leave = {
    user: "hr-1",
    status: "Pending",
    save: async function save() { return this; },
  };
  Leave.findById = async () => leave;
  const response = createResponse();

  try {
    await updateMyLeave({
      user: { _id: "hr-1" },
      params: { id: "personal-leave" },
      body: { status: "Cancelled" },
    }, response);
  } finally {
    Leave.findById = originalFindById;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(leave.status, "Cancelled");
});
