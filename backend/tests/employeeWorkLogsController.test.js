import assert from "node:assert/strict";
import test from "node:test";
import Attendance from "../models/Attendance.js";
import DailyWorkLog from "../models/DailyWorkLog.js";
import {
  addWorkLogEntry,
  getWorkLogAvailability,
} from "../controllers/employeeController.js";

const mockNoCheckout = () => ({
  select: async () => null,
});

const employeeId = "507f1f77bcf86cd799439011";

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

test("work log availability is scoped to the authenticated employee and requested date", async () => {
  const originalFindOne = DailyWorkLog.findOne;
  DailyWorkLog.findOne = (query) => {
    assert.deepEqual(query, { user: employeeId, date: "2026-12-18" });
    return {
      select(fields) {
        assert.equal(fields, "entries.timeSlot");
        return this;
      },
      async lean() {
        return {
          entries: [
            { timeSlot: "09:30 AM - 10:30 AM" },
            { timeSlot: "09:30 AM - 10:30 AM" },
            { timeSlot: "10:30 AM - 11:30 AM" },
          ],
        };
      },
    };
  };

  const response = createResponse();
  try {
    await getWorkLogAvailability({
      user: { _id: employeeId },
      query: { date: "2026-12-18" },
    }, response);
  } finally {
    DailyWorkLog.findOne = originalFindOne;
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, {
    date: "2026-12-18",
    submittedTimeSlots: ["09:30 AM - 10:30 AM", "10:30 AM - 11:30 AM"],
  });
});

test("work log submission validates the date and time slot before writing", async () => {
  const originalUpdateOne = DailyWorkLog.updateOne;
  DailyWorkLog.updateOne = () => assert.fail("Invalid work log data must not be written");

  try {
    for (const [body, expectedMessage] of [
      [
        { date: "2026-02-30", timeSlot: "09:30 AM - 10:30 AM", activity: "Work" },
        "A valid activity date is required (YYYY-MM-DD)",
      ],
      [
        { date: "", timeSlot: "09:30 AM - 10:30 AM", activity: "Work" },
        "A valid activity date is required (YYYY-MM-DD)",
      ],
      [
        { date: "2026-12-18", timeSlot: "09:00 - 10:00", activity: "Work" },
        "Invalid activity time slot",
      ],
    ]) {
      const response = createResponse();
      await addWorkLogEntry({ user: { _id: employeeId }, body }, response);
      assert.equal(response.statusCode, 400);
      assert.equal(response.body.message, expectedMessage);
    }

    const invalidEmployeeResponse = createResponse();
    await addWorkLogEntry({
      user: { _id: "not-an-object-id" },
      body: { date: "2026-12-18", timeSlot: "09:30 AM - 10:30 AM", activity: "Work" },
    }, invalidEmployeeResponse);
    assert.equal(invalidEmployeeResponse.statusCode, 400);
    assert.equal(invalidEmployeeResponse.body.message, "Invalid employee ID");
  } finally {
    DailyWorkLog.updateOne = originalUpdateOne;
  }
});

test("work log submission atomically rejects an already-used slot but accepts another date", async () => {
  const originalAttendanceFindOne = Attendance.findOne;
  const originalUpdateOne = DailyWorkLog.updateOne;
  const originalFindOneAndUpdate = DailyWorkLog.findOneAndUpdate;
  const originalExists = DailyWorkLog.exists;
  const calls = [];
  Attendance.findOne = (query) => {
    calls.push({ type: "check-checkout", query });
    return mockNoCheckout();
  };
  DailyWorkLog.updateOne = async (query, update, options) => {
    calls.push({ type: "ensure-daily-log", query, update, options });
  };
  DailyWorkLog.findOneAndUpdate = async (query, update, options) => {
    calls.push({ type: "append-entry", query, update, options });
    return null;
  };
  DailyWorkLog.exists = async (query) => {
    calls.push({ type: "check-duplicate", query });
    return { _id: "existing-daily-log" };
  };

  const response = createResponse();
  try {
    await addWorkLogEntry({
      user: { _id: employeeId },
      body: {
        date: "2026-12-18",
        timeSlot: "09:30 AM - 10:30 AM",
        activity: "Completed a work item",
      },
    }, response);
  } finally {
    Attendance.findOne = originalAttendanceFindOne;
    DailyWorkLog.updateOne = originalUpdateOne;
    DailyWorkLog.findOneAndUpdate = originalFindOneAndUpdate;
    DailyWorkLog.exists = originalExists;
  }

  assert.equal(response.statusCode, 409);
  assert.match(response.body.message, /already been submitted/i);
  assert.equal(calls[0].type, "check-checkout");
  assert.equal(calls[0].query.user, employeeId);
  assert.deepEqual(calls[0].query.checkOut, { $ne: null });
  assert.deepEqual(calls[1], {
    type: "ensure-daily-log",
    query: { user: employeeId, date: "2026-12-18" },
    update: { $setOnInsert: { user: employeeId, date: "2026-12-18" } },
    options: { upsert: true },
  });
  assert.equal(calls[2].type, "append-entry");
  assert.deepEqual(calls[2].query, {
    user: employeeId,
    date: "2026-12-18",
    entries: { $not: { $elemMatch: { timeSlot: "09:30 AM - 10:30 AM" } } },
  });
  assert.equal(calls[2].update.$push.entries.timeSlot, "09:30 AM - 10:30 AM");
  assert.equal(calls[2].update.$push.entries.activity, "Completed a work item");
  assert.deepEqual(calls[2].options, { new: true, runValidators: true });
  assert.deepEqual(calls[3], {
    type: "check-duplicate",
    query: {
      user: employeeId,
      date: "2026-12-18",
      "entries.timeSlot": "09:30 AM - 10:30 AM",
    },
  });
});

test("work log submission stores the selected date and only the authenticated employee's slot", async () => {
  const originalAttendanceFindOne = Attendance.findOne;
  const originalUpdateOne = DailyWorkLog.updateOne;
  const originalFindOneAndUpdate = DailyWorkLog.findOneAndUpdate;
  let savedEntry;
  Attendance.findOne = () => mockNoCheckout();
  DailyWorkLog.updateOne = async () => {};
  DailyWorkLog.findOneAndUpdate = async (query, update, options) => {
    assert.equal(query.user, employeeId);
    assert.equal(query.date, "2026-12-19");
    assert.deepEqual(query.entries, {
      $not: { $elemMatch: { timeSlot: "09:30 AM - 10:30 AM" } },
    });
    assert.deepEqual(options, { new: true, runValidators: true });
    savedEntry = update.$push.entries;
    return { _id: "daily-log", entries: [savedEntry] };
  };

  const response = createResponse();
  try {
    await addWorkLogEntry({
      user: { _id: employeeId },
      body: {
        date: "2026-12-19",
        timeSlot: "09:30 AM - 10:30 AM",
        activity: "Completed a work item",
      },
    }, response);
  } finally {
    Attendance.findOne = originalAttendanceFindOne;
    DailyWorkLog.updateOne = originalUpdateOne;
    DailyWorkLog.findOneAndUpdate = originalFindOneAndUpdate;
  }

  assert.equal(response.statusCode, 200);
  assert.equal(savedEntry.timeSlot, "09:30 AM - 10:30 AM");
  assert.equal(savedEntry.activity, "Completed a work item");
});

test("work log submission blocks adding entries after checkout for the selected date", async () => {
  const originalAttendanceFindOne = Attendance.findOne;
  const originalUpdateOne = DailyWorkLog.updateOne;
  Attendance.findOne = () => ({
    select: async () => ({ _id: "checked-out-record" }),
  });
  DailyWorkLog.updateOne = () => assert.fail("Checked-out user must not write work log");

  const response = createResponse();
  try {
    await addWorkLogEntry({
      user: { _id: employeeId },
      body: {
        date: "2026-12-18",
        timeSlot: "09:30 AM - 10:30 AM",
        activity: "Completed a work item",
      },
    }, response);
  } finally {
    Attendance.findOne = originalAttendanceFindOne;
    DailyWorkLog.updateOne = originalUpdateOne;
  }

  assert.equal(response.statusCode, 403);
  assert.equal(
    response.body.message,
    "You have already checked out for this date. Work logs cannot be added after checkout."
  );
});
