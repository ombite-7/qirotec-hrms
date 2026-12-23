import assert from "node:assert/strict";
import test from "node:test";
import express from "express";
import vacancyRoutes from "../routes/vacancyRoutes.js";

test("vacancy routes include Team Lead and Tech Lead mutations", () => {
  const router = vacancyRoutes;
  const routes = router.stack
    .filter((layer) => layer.route)
    .map((layer) => ({
      path: layer.route.path,
      methods: layer.route.methods,
    }));

  assert.ok(routes.some(({ path, methods }) => path === "/" && methods.post));
  assert.ok(routes.some(({ path, methods }) => path === "/:id" && methods.put));
  assert.ok(routes.some(({ path, methods }) => path === "/:id" && methods.delete));
});
