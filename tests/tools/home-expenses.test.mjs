import test from "node:test";
import assert from "node:assert/strict";
import { homeExpenses, initialExpenses } from "../../src/lib/home-expenses.ts";

const bill = (amount, period = "monthly") => ({ ...initialExpenses[0], amount, period });

test("default room allocation includes the kitchen and living room and skips empty bills", () => {
  const result = homeExpenses(3, initialExpenses);
  assert.equal(result.rooms, 5);
  assert.equal(result.share, 0);
  assert.equal(result.valid, true);
});

test("combines monthly bills, annual bills and pasted sterling values in pence", () => {
  const result = homeExpenses(3, [bill("£1,000.50"), bill("1,800", "annual"), bill(".50")]);
  assert.equal(result.annual, 1381200);
  assert.equal(result.share, 276240);
  assert.equal(result.monthly, 23020);
  assert.deepEqual(result.rows.map(row => row.share), [240120, 36000, 120]);
});

test("rounds only after splitting the total across all rooms", () => {
  const result = homeExpenses(1, [bill(".01", "annual"), bill(".01", "annual")]);
  assert.equal(result.share, 1);
  assert.equal(result.monthly, 0);
  assert.equal(homeExpenses(4, [bill("60")]).share, 12000);
});

test("invalid amounts suppress misleading partial totals", () => {
  for (const amount of ["-1", "12abc", "0.001", "4,00", "1e3", "1.00.00", "£", "9".repeat(30)]) {
    const result = homeExpenses(3, [bill("100"), bill(amount)]);
    assert.equal(result.valid, false);
    assert.equal(result.rows[1].annual, null);
    assert.equal(result.share, null);
    assert.equal(result.monthly, null);
  }
});
