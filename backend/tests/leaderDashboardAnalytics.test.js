import assert from "node:assert/strict";
import test from "node:test";
import Attendance from "../models/Attendance.js";
import Leave from "../models/Leave.js";
import Project from "../models/Project.js";
import Team from "../models/Team.js";
import User from "../models/User.js";
import { getLeaderDashboardAnalytics } from "../controllers/leaderController.js";

const queryResult = (value) => ({
  select() {
    return this;
  },
  populate() {
    return this;
  },
  lean() {
    return Promise.resolve(value);
  },
});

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

test("Leader analytics aggregates only leader-team records across period and department filters", async () => {
  const teams = [
    {
      _id: "team-a",
      members: [
        { _id: "tech-user", name: "Dev", department: "Technical", position: "SDE1" },
        { _id: "sales-user", name: "Sam", department: "Sales", position: "Sales Executive" },
        { _id: "absent-user", name: "Alex", department: "Technical", position: "" },
      ],
      projects: [],
    },
    {
      _id: "team-b",
      members: [
        { _id: "tech-user", name: "Dev", department: "Technical", position: "SDE1" },
        { _id: "hr-user", name: "Harper", department: "HR", position: "HR" },
      ],
      projects: ["legacy-project"],
    },
  ];
  const projects = [
    {
      _id: "project-a",
      name: "Alpha",
      startDate: "2026-01-01",
      endDate: "2026-04-01",
      status: "Planning",
      completion: 10,
      assignedTeams: ["team-a"],
    },
    {
      _id: "legacy-project",
      name: "Legacy",
      startDate: "2026-02-01",
      endDate: "2026-05-01",
      status: "In Progress",
      completion: 100,
      assignedTeams: ["unrelated-team"],
    },
  ];
  const attendanceRecords = [
    { user: "tech-user", status: "Present" },
    { user: "sales-user", status: "Present" },
  ];
  const approvedLeaves = [
    { user: "sales-user", halfDay: true },
    { user: "hr-user", halfDay: false },
  ];
  const personnel = [
    { department: "Technical", position: "SDE 1" },
    { department: "Technical", position: "Backend Developer" },
    { department: "Sales", position: "Sales Executive" },
    { department: "HR", position: "HR" },
  ];
  const originalMethods = {
    teamFind: Team.find,
    projectFind: Project.find,
    attendanceFind: Attendance.find,
    leaveFind: Leave.find,
    userFind: User.find,
  };
  let selectedPeriod = "daily";

  Team.find = (query) => {
    assert.deepEqual(query, { leader: "leader-1" });
    return queryResult(teams);
  };
  Project.find = (query) => {
    assert.deepEqual(query.$or[0].assignedTeams.$in, ["team-a", "team-b"]);
    assert.deepEqual(query.$or[1]._id.$in, ["legacy-project"]);
    return queryResult(projects);
  };
  Attendance.find = (query) => {
    assert.deepEqual(new Set(query.user.$in), new Set(["tech-user", "sales-user", "absent-user", "hr-user"]));
    if (selectedPeriod === "all") {
      assert.equal(query.date, undefined);
    } else {
      assert.ok(query.date.$gte instanceof Date);
      assert.ok(query.date.$lte instanceof Date);
    }
    return queryResult(attendanceRecords);
  };
  Leave.find = (query) => {
    assert.equal(query.status, "Approved");
    if (selectedPeriod === "all") {
      assert.ok(query.fromDate.$lte instanceof Date);
      assert.equal(query.toDate, undefined);
    } else {
      assert.ok(query.fromDate.$lte instanceof Date);
      assert.ok(query.toDate.$gte instanceof Date);
    }
    return queryResult(approvedLeaves);
  };
  User.find = (query) => {
    assert.deepEqual(query, { role: { $ne: "admin" }, isActive: { $ne: false } });
    return queryResult(personnel);
  };

  try {
    const dailyResponse = createResponse();
    await getLeaderDashboardAnalytics(
      { user: { _id: "leader-1" }, query: { period: "daily", department: "all" } },
      dailyResponse
    );

    assert.equal(dailyResponse.statusCode, 200);
    assert.deepEqual(dailyResponse.body.projects, {
      total: 2,
      completed: 1,
      ongoing: 1,
      details: [
        {
          _id: "project-a",
          name: "Alpha",
          startDate: "2026-01-01",
          expectedCompletionDate: "2026-04-01",
          status: "Ongoing",
          assignedEmployees: ["Alex", "Dev", "Sam"],
        },
        {
          _id: "legacy-project",
          name: "Legacy",
          startDate: "2026-02-01",
          expectedCompletionDate: "2026-05-01",
          status: "Completed",
          assignedEmployees: ["Dev", "Harper"],
        },
      ],
    });
    assert.deepEqual(dailyResponse.body.attendance, [
      { name: "Present", count: 1 },
      { name: "Absent", count: 1 },
      { name: "On Leave", count: 1 },
      { name: "Half Day", count: 1 },
    ]);
    assert.equal(
      dailyResponse.body.positions.find((item) => item.position === "SDE 1").count,
      1
    );
    assert.equal(
      dailyResponse.body.positions.find((item) => item.position === "Sales Executive").percentage,
      25
    );

    for (const [period, department, expectedPositions] of [
      ["weekly", "Sales", ["Sales Executive"]],
      ["monthly", "Technical", ["Backend Developer", "SDE 1"]],
      ["all", "HR", ["HR"]],
    ]) {
      selectedPeriod = period;
      const response = createResponse();
      await getLeaderDashboardAnalytics(
        { user: { _id: "leader-1" }, query: { period, department } },
        response
      );
      assert.equal(response.statusCode, 200);
      assert.deepEqual(
        response.body.positions.map((item) => item.position).sort(),
        [...expectedPositions].sort()
      );
    }
  } finally {
    Team.find = originalMethods.teamFind;
    Project.find = originalMethods.projectFind;
    Attendance.find = originalMethods.attendanceFind;
    Leave.find = originalMethods.leaveFind;
    User.find = originalMethods.userFind;
  }
});

test("Leader analytics rejects unsupported filters before querying data", async () => {
  const originalTeamFind = Team.find;
  Team.find = () => {
    assert.fail("Invalid filters must be rejected before database access");
  };
  const response = createResponse();

  try {
    await getLeaderDashboardAnalytics(
      { user: { _id: "leader-1" }, query: { period: "yearly", department: "all" } },
      response
    );
  } finally {
    Team.find = originalTeamFind;
  }

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.body, { message: "Invalid analytics filter" });
});

test("Team Lead analytics returns a safe empty result when no teams exist", async () => {
  const originalTeamFind = Team.find;
  const originalProjectFind = Project.find;
  const originalAttendanceFind = Attendance.find;
  const originalLeaveFind = Leave.find;
  const originalUserFind = User.find;

  Team.find = () => queryResult([]);
  Project.find = () => queryResult([]);
  Attendance.find = () => assert.fail("No attendance query should run without team members");
  Leave.find = () => assert.fail("No leave query should run without team members");
  User.find = () => queryResult([]);

  const response = createResponse();
  try {
    await getLeaderDashboardAnalytics(
      { user: { _id: "team-lead-1", role: "team_lead" }, query: { period: "daily", department: "all" } },
      response
    );
  } finally {
    Team.find = originalTeamFind;
    Project.find = originalProjectFind;
    Attendance.find = originalAttendanceFind;
    Leave.find = originalLeaveFind;
    User.find = originalUserFind;
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body.projects, { total: 0, completed: 0, ongoing: 0, details: [] });
  assert.deepEqual(response.body.attendance, [
    { name: "Present", count: 0 },
    { name: "Absent", count: 0 },
    { name: "On Leave", count: 0 },
    { name: "Half Day", count: 0 },
  ]);
});

test("Leader position distribution includes active employees beyond leader's teams", async () => {
  const originalTeamFind = Team.find;
  const originalProjectFind = Project.find;
  const originalAttendanceFind = Attendance.find;
  const originalLeaveFind = Leave.find;
  const originalUserFind = User.find;

  Team.find = () => queryResult([{
    _id: "team-a",
    members: [
      { _id: "user-1", name: "Frontend User", department: "Technical", position: "Frontend Developer" },
    ],
    projects: [],
  }]);
  Project.find = () => queryResult([]);
  Attendance.find = () => queryResult([]);
  Leave.find = () => queryResult([]);
  User.find = () => queryResult([
    { department: "Technical", position: "Frontend Developer" },
    { department: "Technical", position: "Backend Developer" },
    { department: "Technical", position: "Tech Lead" },
    { department: "Sales", position: "Sales Executive" },
    { department: "HR", position: "HR" },
    { department: "Technical", position: "" },
  ]);

  const response = createResponse();
  try {
    await getLeaderDashboardAnalytics(
      { user: { _id: "leader-1" }, query: { period: "daily", department: "all" } },
      response
    );
  } finally {
    Team.find = originalTeamFind;
    Project.find = originalProjectFind;
    Attendance.find = originalAttendanceFind;
    Leave.find = originalLeaveFind;
    User.find = originalUserFind;
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(
    response.body.positions.map(({ position, count }) => ({ position, count })),
    [
      { position: "Frontend Developer", count: 1 },
      { position: "Backend Developer", count: 1 },
      { position: "Tech Lead", count: 1 },
      { position: "Sales Executive", count: 1 },
      { position: "HR", count: 1 },
    ]
  );
});
