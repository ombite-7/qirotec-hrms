import assert from "node:assert/strict";
import test from "node:test";
import Leave from "../models/Leave.js";
import Team from "../models/Team.js";
import { getLeaderTeamLeaves, updateMyLeaderLeave } from "../controllers/leaderController.js";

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

test("Leader can view leave requests only from employee members of their own teams", async () => {
  const originalTeamFind = Team.find;
  const originalLeaveFind = Leave.find;
  const teamLeaves = [{ _id: "employee-leave", user: { name: "Team Employee" } }];
  let populateFields;

  Team.find = (query) => {
    assert.deepEqual(query, { leader: "leader-1" });
    return {
      select(fields) {
        assert.equal(fields, "members");
        return this;
      },
      populate(path, fields) {
        assert.equal(path, "members");
        assert.equal(fields, "_id role");
        return Promise.resolve([
          {
            members: [
              { _id: "employee-1", role: "employee" },
              { _id: "employee-1", role: "employee" },
              { _id: "leader-1", role: "leader" },
            ],
          },
        ]);
      },
    };
  };
  Leave.find = (query) => {
    assert.deepEqual(query, { user: { $in: ["employee-1"] } });
    return {
      populate(path, fields) {
        populateFields = [path, fields];
        return this;
      },
      sort: async (sort) => {
        assert.deepEqual(sort, { appliedAt: -1 });
        return teamLeaves;
      },
    };
  };

  const response = createResponse();
  try {
    await getLeaderTeamLeaves({ user: { _id: "leader-1" } }, response);
  } finally {
    Team.find = originalTeamFind;
    Leave.find = originalLeaveFind;
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(populateFields, ["user", "name employeeId department position"]);
  assert.deepEqual(response.body, teamLeaves);
});

test("Leader with no employee team members receives an empty leave list", async () => {
  const originalTeamFind = Team.find;
  const originalLeaveFind = Leave.find;
  Team.find = () => ({
    select() {
      return this;
    },
    populate: async () => [{ members: [{ _id: "leader-1", role: "leader" }] }],
  });

  test("Leader team leave lookup tolerates teams without populated members", async () => {
    const originalTeamFind = Team.find;
    const originalLeaveFind = Leave.find;

    Team.find = () => ({
      select() {
        return this;
      },
      populate: async () => [{ _id: "team-1", members: undefined }],
    });
    Leave.find = () => assert.fail("Should not query leaves without eligible team members");

    const response = createResponse();
    try {
      await getLeaderTeamLeaves({ user: { _id: "leader-1" } }, response);
    } finally {
      Team.find = originalTeamFind;
      Leave.find = originalLeaveFind;
    }

    assert.equal(response.statusCode, 200);
    assert.deepEqual(response.body, []);
  });
  Leave.find = () => assert.fail("Should not query leaves without eligible team members");

  const response = createResponse();
  try {
    await getLeaderTeamLeaves({ user: { _id: "leader-1" } }, response);
  } finally {
    Team.find = originalTeamFind;
    Leave.find = originalLeaveFind;
  }

  assert.equal(response.statusCode, 200);
  assert.deepEqual(response.body, []);
});

test("Leader cannot change a leave status through the self-edit endpoint", async () => {
  const originalFindById = Leave.findById;
  Leave.findById = () => assert.fail("Status change should be rejected before loading a leave");

  try {
    for (const status of ["Approved", "Rejected"]) {
      const response = createResponse();
      await updateMyLeaderLeave({
        user: { _id: "leader-1" },
        params: { id: "leave-1" },
        body: { status },
      }, response);

      assert.equal(response.statusCode, 403);
      assert.deepEqual(response.body, { message: "Leaders cannot modify leave request status" });
    }
  } finally {
    Leave.findById = originalFindById;
  }
});
