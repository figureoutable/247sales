import test from "node:test";
import assert from "node:assert/strict";
import { outcomes } from "../../scripts/seo/outcomes.mjs";

const row = { path: "/", qualified: 3, clients: 1, mrr: 125.1 };
const path = "/services/vat";
const run = (rows) => outcomes({ env: { SEO_OUTCOMES_JSON: JSON.stringify(rows) }, paths: [path] });

test("disabled, empty report and malformed configuration remain distinct", () => {
  assert.equal(outcomes({ env: {} }).status, "disabled");
  assert.equal(outcomes({ env: { SEO_OUTCOMES_JSON: "" } }).status, "disabled");
  assert.equal(run([]).status, "ok");
  for (const invalid of ["[private", "null", "true", "{}", "42", 12]) {
    const report = outcomes({ env: { SEO_OUTCOMES_JSON: invalid } });
    assert.equal(report.status, "error");
    assert.doesNotMatch(JSON.stringify(report), /private/);
  }
});

test("accepts the homepage and public subpages, summing fees in pence", () => {
  const rows = [row, { path, qualified: 5, clients: 2, mrr: 200.2 }];
  const result = run(rows);
  assert.equal(result.status, "ok");
  assert.deepEqual(result.rows, rows);
  assert.equal(result.qualified, 8);
  assert.equal(result.clients, 3);
  assert.equal(result.mrr, 325.3);
  assert.equal(run([{ ...row, mrr: 0, clients: 0 }]).status, "ok");
});

test("rejects the entire report on duplicates, private fields or unexpected pages", () => {
  for (const second of [
    row,
    null,
    [],
    { ...row, path, email: "private" },
    { ...row, path: "/not-listed" },
    { ...row, path: "/?name=private" },
    { path, qualified: 1, clients: 1 },
  ]) {
    const result = run([row, second]);
    assert.equal(result.status, "error");
    assert.deepEqual(result.rows, []);
    assert.equal(result.mrr, 0);
    assert.doesNotMatch(JSON.stringify(result), /private|not-listed/);
  }
});

test("refuses impossible counts, numeric coercion, fractions of a penny and unsafe totals", () => {
  for (const change of [
    { qualified: -2 },
    { clients: -1 },
    { qualified: 1.2 },
    { clients: 1.3 },
    { clients: 4 },
    { clients: 0 },
    { qualified: "3" },
    { mrr: null },
    { mrr: -0.01 },
    { mrr: 0.001 },
    { mrr: "20.50" },
    { mrr: 1e16 },
  ])
    assert.equal(run([{ ...row, ...change }]).status, "error");
  assert.equal(run([row, { ...row, path, qualified: Number.MAX_SAFE_INTEGER }]).status, "error");
});
