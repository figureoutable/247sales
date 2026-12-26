import { test } from "node:test";
import assert from "node:assert/strict";
import { JSDOM, VirtualConsole } from "jsdom";
import { webcrypto } from "node:crypto";
import { build, collect } from "../../scripts/seo/run.mjs";
import { render } from "../../scripts/seo/report.mjs";
import { protect } from "../../scripts/seo/private.mjs";

const now = new Date("2026-12-26T10:00:00Z");
const password = "a-long-test-value-for-offline-qa-only";
function dom(html) {
  const vc = new VirtualConsole();
  const errors = [];
  vc.on("jsdomError", (e) => errors.push(e.message));
  const js = new JSDOM(html, { runScripts: "outside-only", virtualConsole: vc });
  const { window: w } = js;
  w.scrollTo = w.HTMLElement.prototype.scrollIntoView = () => {};
  Object.defineProperty(w, "crypto", { value: webcrypto });
  Object.assign(w, { TextEncoder, TextDecoder });
  for (const script of w.document.scripts) if (!script.type) w.eval(script.textContent);
  return { w, d: w.document, errors };
}
test("offline run ignores credentials, all tabs and filters work, data links can be reviewed", async (t) => {
  let calls = 0;
  const data = await collect({
    now,
    offline: true,
    env: { CAL_API_KEY: "no request", SEO_SAMPLE_SEARCH: "1", SEO_DRAFT: "1" },
    fetchImpl: async () => {
      calls++;
      throw Error();
    },
  });
  assert.equal(calls, 0);
  assert.equal(data.draft.status, "disabled");
  assert(data.local.articles > 0 && data.local.services > 0 && data.local.towns > 0);
  data.local.pages[0].title = '<script>alert("hello")</script>';
  data.optimisation = {
    suggestions: [{ path: "/services/vat", title: "Test", description: "Draft", reason: "Check" }],
    reviewFile: [{ title: "Test" }],
  };
  const { w, d, errors } = dom(render(data));
  t.after(() => w.close());
  assert.equal(d.scripts.length, 1);
  assert.equal(d.querySelectorAll("nav button").length, 7);
  for (const b of d.querySelectorAll("nav button")) {
    b.click();
    assert.equal(d.querySelectorAll("main>section:not([hidden])").length, 1);
    assert.equal(d.querySelector("main>section:not([hidden])").id, b.dataset.view);
    assert.equal(b.getAttribute("aria-pressed"), "true");
  }
  d.querySelector('nav [data-view="content"]').click();
  const input = d.querySelector("#content input"),
    rows = d.querySelectorAll("#content tbody tr");
  input.value = "Guildford";
  input.dispatchEvent(new w.Event("input"));
  assert([...rows].filter((row) => !row.hidden).every((row) => row.textContent.includes("Guildford")));
  assert([...rows].some((r) => !r.hidden));
  input.value = "";
  input.dispatchEvent(new w.Event("input"));
  assert([...rows].every((r) => !r.hidden));
  const link = d.querySelector('a[download="seo-approved.json"]');
  assert.deepEqual(JSON.parse(Buffer.from(link.href.split(",")[1], "base64").toString()), [
    { title: "Test" },
  ]);
  assert.deepEqual(errors, []);
});
test("CI blocks missing passwords before any API usage and handles partial providers safely", async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls++;
    throw new Error("never show raw private details");
  };
  const env = { GITHUB_ACTIONS: "true", CAL_API_KEY: "fake", SEO_AUDIT_DISABLED: "1" };
  await assert.rejects(build({ env, fetchImpl }), /PASSWORD/);
  assert.equal(calls, 0);
  const partial = await build({ env: { ...env, SEO_REPORT_PASSWORD: password }, now, fetchImpl });
  assert.deepEqual(partial.failures, ["bookings"]);
  assert(!partial.report.includes("never show raw private details"));
  assert(!partial.report.includes("Search performance"));
  assert(!partial.hasDraft);
});
test("encrypted reports open with the report password, reject incorrect passwords and preserve patch newlines", async (t) => {
  const data = await collect({ now, offline: true });
  const patch = "diff --git a/sample b/sample\n+EXAMPLE-CONTENT\n";
  data.draft = { status: "ok", note: "For review", title: "Example draft", body: "EXAMPLE-CONTENT", patch };
  const html = render(data),
    sealed = await protect(html, password);
  assert(!sealed.includes("EXAMPLE-CONTENT") && !sealed.includes(password));
  const { w, d } = dom(sealed);
  t.after(() => w.close());
  async function attempt(value) {
    d.querySelector("input").value = value;
    d.querySelector("form").dispatchEvent(new w.Event("submit", { cancelable: true }));
    for (let i = 0; i < 250 && d.querySelector("output")?.textContent === "Opening…"; i++)
      await new Promise((r) => setTimeout(r, 20));
  }
  await attempt("wrong");
  assert(!d.querySelector("iframe"));
  assert.match(d.querySelector("output").textContent, /unlock/);
  await attempt(password);
  assert.equal(d.querySelector("iframe")?.srcdoc === html, true);
  const clear = dom(d.querySelector("iframe").srcdoc);
  t.after(() => clear.w.close());
  const link = clear.d.querySelector('a[download="article.patch"]');
  assert.equal(Buffer.from(link.href.split(",")[1], "base64").toString(), patch);
});
