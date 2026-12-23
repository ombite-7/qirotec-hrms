import assert from "node:assert/strict";
import test from "node:test";
import mongoose from "mongoose";
import Team from "../models/Team.js";
import User from "../models/User.js";
import {
  createTeam,
  deleteTeam,
  updateTeam,
} from "../controllers/adminController.js";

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

test("Leader team creation saves multiple selected employees under the authenticated leader", async () => {
  const memberIds = [new mongoose.Types.ObjectId(), new mongoose.Types.ObjectId()];
  const leaderId = new mongoose.Types.ObjectId();
  const requestedLeaderId = new mongoose.Types.ObjectId();
  const originalFindOne = Team.findOne;
  const originalSave = Team.prototype.save;
  const originalUserFind = User.find;
  let savedTeam;

  Team.findOne = async (query) => {
    assert.equal(query.name.source, "^Frontend Team$");
    assert.equal(query.name.flags, "i");
    return null;
  };
  Team.prototype.save = async function saveTeam() {
    savedTeam = this;
    return this;
  };
  User.find = (query) => {
    assert.deepEqual(query, {
      _id: { $in: memberIds.map((id) => id.toString()) },
      role: "employee",
    });
    return { select: async () => memberIds.map((_id) => ({ _id })) };
  };

  const response = createResponse();
  try {
    await createTeam(
      {
        user: { _id: leaderId, role: "leader" },
        body: {
          name: "Frontend Team",
          leader: requestedLeaderId.toString(),
          members: memberIds.map((id) => id.toString()),
        },
      },
      response
    );
  } finally {
    Team.findOne = originalFindOne;
    Team.prototype.save = originalSave;
    User.find = originalUserFind;
  }

  assert.equal(response.statusCode, 201);
  assert.equal(savedTeam.leader.toString(), leaderId.toString());
  assert.deepEqual(
    savedTeam.members.map((id) => id.toString()),
    memberIds.map((id) => id.toString())
  );
  assert.equal(savedTeam.position, undefined);
});

test("Leader team creation rejects users who are not eligible employees", async () => {
  const memberId = new mongoose.Types.ObjectId();
  const originalFindOne = Team.findOne;
  const originalUserFind = User.find;
  Team.findOne = () => {
    assert.fail("Invalid employee selection must be rejected before team lookup");
  };
  User.find = () => ({ select: async () => [] });

  const response = createResponse();
  try {
    await createTeam(
      {
        user: { _id: new mongoose.Types.ObjectId(), role: "leader" },
        body: {
          name: "Frontend Team",
          members: [memberId.toString()],
        },
      },
      response
    );
  } finally {
    Team.findOne = originalFindOne;
    User.find = originalUserFind;
  }

  assert.equal(response.statusCode, 400);
  assert.deepEqual(response.body, {
    message: "Only eligible employees can be assigned",
  });
});

test("Leader team updates and deletes are limited to teams they own", async () => {
  const memberId = new mongoose.Types.ObjectId();
  const leaderId = new mongoose.Types.ObjectId();
  const originalMethods = {
    teamFindOne: Team.findOne,
    teamFindOneAndUpdate: Team.findOneAndUpdate,
    teamFindOneAndDelete: Team.findOneAndDelete,
    userFind: User.find,
  };
  Team.findOne = async () => null;
  User.find = () => ({ select: async () => [{ _id: memberId }] });
  Team.findOneAndUpdate = async (filter) => {
    assert.deepEqual(filter, { _id: "team-id", leader: leaderId });
    return null;
  };
  Team.findOneAndDelete = async (filter) => {
    assert.deepEqual(filter, { _id: "team-id", leader: leaderId });
    return null;
  };

  const updateResponse = createResponse();
  const deleteResponse = createResponse();
  try {
    await updateTeam(
      {
        user: { _id: leaderId, role: "leader" },
        params: { id: "team-id" },
        body: { name: "Team", members: [memberId.toString()] },
      },
      updateResponse
    );
    await deleteTeam(
      { user: { _id: leaderId, role: "leader" }, params: { id: "team-id" } },
      deleteResponse
    );
  } finally {
    Team.findOne = originalMethods.teamFindOne;
    Team.findOneAndUpdate = originalMethods.teamFindOneAndUpdate;
    Team.findOneAndDelete = originalMethods.teamFindOneAndDelete;
    User.find = originalMethods.userFind;
  }

  assert.equal(updateResponse.statusCode, 404);
  assert.equal(deleteResponse.statusCode, 404);
});
