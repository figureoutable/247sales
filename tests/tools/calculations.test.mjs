import test from "node:test"
import assert from "node:assert/strict"
import { tools, calculate, getTool, formatGBP } from "../../src/lib/tools.ts"

const defaults = slug => Object.fromEntries(getTool(slug).fields.map(f => [f.key, f.initial]))
const result = (slug, patch = {}) => calculate(slug, { ...defaults(slug), ...patch })
const values = report => report.metrics.map(m => m.value)

test("all five tools have valid, deterministic browser and server examples", () => {
  assert.deepEqual(tools.map(t => t.slug), ["tax-savings", "financial-health", "accountant-fees", "cash-flow", "bookkeeping-time"])
  assert.equal(getTool("toString"), undefined)
  for (const tool of tools) {
    const answers = Object.freeze(defaults(tool.slug))
    assert.equal(tool.fields.length, Object.keys(answers).length)
    for (const field of tool.fields) {
      if (field.unit === "choice") assert.equal(field.options.length, field.max + 1)
    }
    const report = calculate(tool.slug, answers)
    assert.deepEqual(report, calculate(tool.slug, JSON.parse(JSON.stringify(answers))))
    assert.equal(new Set(report.actions).size, 3)
    assert.equal(new Set(report.questions).size, 3)
    assert.ok(report.questions.every(q => q.endsWith("?")))
    assert.ok(report.summary && report.label && report.value && report.metrics.length >= 3)
    assert.doesNotMatch(JSON.stringify(report), /Infinity|NaN|undefined/)
  }
})

test("tax annualises repeat costs, includes each one-off cost once and caps at profit", () => {
  const tax = patch => result("tax-savings", patch)
  assert.equal(tax().value, "£390")
  assert.deepEqual(values(tax()), ["£1,500", "£1,950", "£34,050"])
  assert.equal(tax({ profit: 99.95, rate: 21.25 }).value, "£21.24")
  assert.equal(tax({ rate: 0 }).value, "£0")
  assert.equal(tax({ profit: 0 }).value, "£0")
  assert.equal(tax({ monthly: 0, once: 0.05, rate: 10 }).value, "£0.01")
})

test("financial health uses four equal checks and prioritises the lowest-scoring answers", () => {
  const health = patch => result("financial-health", patch)
  assert.equal(health().value, "50/100")
  assert.match(health().actions[0], /overdue/)
  for (const buffer of [0,1,2]) for (const profitability of [0,1,2]) {
    for (const invoices of [0,1,2]) for (const records of [0,1,2]) {
      const report = health({ buffer, profitability, invoices, records })
      assert.equal(report.value, Math.round((buffer + profitability + invoices + records) * 12.5) + "/100")
    }
  }
  assert.match(health({ buffer: 2, invoices: 2, records: 0 }).actions[0], /unreconciled/)
})

test("fee comparison accounts for switching costs in year one only, including a tie", () => {
  const fees = patch => result("accountant-fees", patch)
  assert.equal(fees().value, "£80")
  assert.deepEqual(values(fees()), ["£2,580", "£2,500", "£2,400"])
  assert.equal(fees({ setup: 180 }).value, "£0")
  const higher = fees({ setup: 180.01 })
  assert.equal(higher.value, "£0.01")
  assert.match(higher.label, /Extra cost/)
  assert.match(higher.summary, /£180 less/)
  assert.equal(fees({ current: 199.99, alternative: 199.99, currentExtras: 0, setup: 0 }).value, "£0")
})

test("cash rolls balances forward, includes overdrafts and only subtracts the bill once", () => {
  const cash = patch => result("cash-flow", patch)
  assert.deepEqual(cash().series.map(month => month.value), [14250, 8000, 9750])
  assert.equal(cash().value, "£8,000")
  const overdraft = cash({ opening: -50, receipts: 100, payments: 50, extra: 100.01, when: 0 })
  assert.deepEqual(values(overdraft), ["-£100.01", "-£50.01", "-£0.01"])
  assert.equal(overdraft.value, "-£100.01")
  const end = cash({ when: 2, opening: 0, receipts: 100.01, payments: 100, extra: 0.05 })
  assert.deepEqual(end.series.map(s => formatGBP(s.value)), ["£0.01", "£0.02", "-£0.02"])
  assert.equal(end.value, "-£0.02")
})

test("time value deducts fees even when no hours are freed, and preserves quarter hours", () => {
  const time = patch => result("bookkeeping-time", patch)
  assert.equal(time().value, "120 hours")
  assert.deepEqual(values(time()), ["£6,000", "£2,160", "£3,840"])
  assert.deepEqual(values(time({ retained: 12 })), ["£0", "£2,160", "-£2,160"])
  assert.deepEqual(values(time({ hours: 2.25, hourly: 2.01, fee: 0.50 })), ["£6.03", "£6", "£0.03"])
  assert.throws(() => time({ retained: 12.25 }), /exceed/)
})

test("invalid slugs, objects, extra fields, precision, nonnumbers and bounds fail closed", () => {
  const answers = defaults("tax-savings")
  assert.throws(() => calculate("__proto__", answers))
  for (const bad of [null, [], "text", {}, { ...answers, foo: 1 }, Object.create(answers)]) {
    assert.throws(() => calculate("tax-savings", bad))
  }
  const { rate, ...partial } = answers
  assert.throws(() => calculate("tax-savings", { ...partial, missing: rate }))
  assert.throws(() => result("financial-health", { invoices: 1.5 }))
  assert.throws(() => result("bookkeeping-time", { hours: 4.1 }))
  assert.throws(() => result("accountant-fees", { current: 0.001 }))
  for (const tool of tools) for (const field of tool.fields) {
    for (const bad of [NaN, Infinity, null, true, "10", [], field.min - field.step, field.max + field.step]) {
      assert.throws(() => result(tool.slug, { [field.key]: bad }))
    }
  }
})
