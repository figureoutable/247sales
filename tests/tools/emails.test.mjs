import assert from "node:assert/strict";
import test from "node:test";
import { JSDOM } from "jsdom";
import { tools, calculate, getTool } from "../../src/lib/tools.ts";
import { followupEmail, reportEmail, staffEmail } from "../../src/lib/lead-emails.ts";

const cash = getTool("cash-flow");
const result = calculate(cash.slug, { opening: -2482.50, receipts: 2000, payments: 0, extra: 0, when: 0 });
const fields = [{ label: "Opening balance", value: "-£2,482.50" }];
const confirm = "https://tryfigures.com/confirm?token=signed&intent=followup";
const unsubscribe = "https://tryfigures.com/unsubscribe?token=signed&scope=all";
const booking = "https://cal.com/figures/discoverycall";

function inspect(message, expected) {
  const doc = new JSDOM(message.html).window.document;
  assert.equal(doc.title, message.subject);
  assert.equal(doc.querySelectorAll("img, script, iframe, form").length, 0);
  for (const value of [...expected, "Figures & Finance Limited", "joshua@tryfigures.com"]) {
    assert.ok(doc.body.textContent.includes(value), `Missing in HTML: ${value}`);
    assert.ok(message.text.includes(value), `Missing in plain text: ${value}`);
  }
  return [...doc.links].map(a => a.href).filter(href => !href.startsWith("mailto:"));
}

test("the complete report is available without follow-up permission", () => {
  const email = reportEmail(cash, result, undefined, fields);
  const links = inspect(email, [
    cash.title, cash.note, result.label, result.value, result.summary, result.metrics[0].value, ...result.actions,
    ...result.questions, fields[0].label, fields[0].value, "Month 1", "-£482.50", "£1,517.50",
  ]);
  assert.deepEqual(links, []);
  assert.equal(email.text.match(/Month 1 — /g).length, 1);
  assert.doesNotMatch(email.text + email.html, /follow-up|cal\.com/i);
  assert.doesNotMatch(email.subject, /£/);
});

test("all five tools include the actual result, breakdown, limitations and next steps", () => {
  for (const tool of tools) {
    const values = Object.fromEntries(tool.fields.map(field => [field.key, field.initial]));
    const report = calculate(tool.slug, values);
    inspect(reportEmail(tool, report), [
      tool.title, tool.note, report.value, report.summary, ...report.metrics.flatMap(row => [row.label, row.value]),
      ...report.actions, ...report.questions,
    ]);
  }
});

test("the optional request adds one confirmation link, never a booking pitch", () => {
  const email = reportEmail(cash, { ...result, series: undefined }, confirm);
  assert.deepEqual(inspect(email, ["Confirm your two follow-up emails", "within 48 hours", result.value]), [confirm]);
  assert.ok(email.text.indexOf(confirm) < email.text.indexOf("What to bear in mind"));
  assert.ok(email.text.includes(confirm));
  assert.doesNotMatch(email.text, /Your inputs|Forecast closing balances|cal\.com/);
});

test("each sequence has its own tip, invitation and unsubscribe in both formats", () => {
  const subjects = new Set();
  for (const tool of tools) {
    for (const stage of [1, 2]) {
      const message = followupEmail(tool, stage, unsubscribe);
      const hrefs = inspect(message, [tool.title, `Follow-up ${stage} of 2`, "Josh Lee", "Unsubscribe",
        stage === 1 ? "about five days" : "This is the final email"]);
      assert.ok(message.text.includes(unsubscribe));
      assert.deepEqual(hrefs, stage === 1 ? [unsubscribe] : [booking, unsubscribe]);
      assert.equal(message.text.includes(booking), stage === 2);
      subjects.add(message.subject);
    }
  }
  assert.equal(subjects.size, 10);
});

test("staff notifications distinguish pending confirmation from report-only requests", () => {
  const email = "acme+receipt@example.org";
  for (const requested of [false, true]) {
    const message = staffEmail(cash, email, requested);
    assert.deepEqual(inspect(message, [cash.title, email, "Only contact this person separately if they ask you to",
      requested ? "requires email confirmation" : "Report only"]), []);
    assert.ok(!message.subject.includes(email));
    assert.doesNotMatch(message.text + message.html, /£|cal\.com/);
  }
});

test("templates escape HTML, preserve signed links and reject unsafe link protocols", () => {
  const input = '<img src=x onerror="bad()"> & <script>x</script>';
  inspect(reportEmail(cash, { ...result, summary: input }), [input]);
  inspect(staffEmail(cash, input, false), [input]);
  for (const url of ["javascript:alert(1)", "http://example.org/token", "https://a@b.test/x"]) {
    assert.throws(() => reportEmail(cash, result, url));
    assert.throws(() => followupEmail(cash, 2, url));
  }
});
