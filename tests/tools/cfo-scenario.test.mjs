import test from "node:test";
import assert from "node:assert/strict";
import { projectCash, scenarios } from "../../src/lib/cfo-scenario.ts";

test("CFO preview separates projected cash from the six-month change", () => {
  const results = scenarios.map(s => projectCash(s.initial * s.direction));
  assert.deepEqual(results.map(x => x.closing), [21000, 54000, 46500]);
  assert.deepEqual(results.map(x => x.difference), [-21000, 12000, 4500]);
  assert.deepEqual(results[0].balances, [30000, 28500, 27000, 25500, 24000, 22500, 21000]);
  assert.equal(projectCash(0).closing, projectCash(0).baseline);
  assert.equal(projectCash(-8000).closing, -6000);
});
