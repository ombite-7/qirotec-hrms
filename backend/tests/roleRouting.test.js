import assert from "node:assert/strict";
import test from "node:test";
import { getDashboardRoute, isLeaderRole } from "../utils/roleRouting.js";

test("Team Lead and Tech Lead positions route to the existing Leader dashboard", () => {
  assert.equal(isLeaderRole({ role: "leader", position: "Team Lead" }), true);
  assert.equal(isLeaderRole({ role: "leader", position: "Tech Lead" }), true);
  assert.equal(isLeaderRole({ role: "team_lead" }), true);
  assert.equal(isLeaderRole({ role: "tech_lead" }), true);

  assert.equal(getDashboardRoute({ role: "leader", position: "Team Lead" }), "/leader-dashboard");
  assert.equal(getDashboardRoute({ role: "leader", position: "Tech Lead" }), "/leader-dashboard");
});

test("Other roles keep their existing dashboard routes", () => {
  assert.equal(getDashboardRoute({ role: "admin" }), "/admin-dashboard");
  assert.equal(getDashboardRoute({ role: "manager" }), "/manager-dashboard");
  assert.equal(getDashboardRoute({ role: "hr" }), "/hr-dashboard");
  assert.equal(getDashboardRoute({ role: "employee" }), "/employee-dashboard");
});
