import test from "node:test";
import assert from "node:assert/strict";
import { citations, editorialTopics, landscape, localDraft, market } from "../../scripts/seo/discovery.mjs";

const now = new Date("2026-12-26T10:00:00Z");
const env = {
  SEO_SAMPLE_AI: "1",
  OPENAI_API_KEY: "private-ai",
  SEO_SEARCH_MODEL: "fake-model",
  SEO_SAMPLE_SEARCH: "1",
  BRAVE_SEARCH_KEY: "private-brave",
};

test("editorial topics only use approved templates and deduplicate themes", () => {
  const row = { position: 8, impressions: 35 };
  const ideas = editorialTopics([
    { ...row, query: "private payroll customer" },
    { ...row, query: "paye private" },
    { ...row, query: "private cash flow" },
    { ...row, query: "private vat", position: 3 },
    { ...row, query: "private accounting", impressions: 19 },
    { ...row, query: "unrelated private" },
  ]);
  assert.deepEqual(
    ideas.map((x) => x.category),
    ["Payroll", "Cash Flow"],
  );
  assert.doesNotMatch(JSON.stringify(ideas), /private/);
  const markets = new Set([0, 1, 2, 3].map((i) => market(new Date(+now + i * 604800000))));
  assert.equal(markets.size, 4);
  assert.ok(localDraft(now).includes(market(now)));
});

test("paid sampling needs opt-in and credentials, with no requests before both exist", async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls++;
    return new Response("private-credentials", { status: 401 });
  };
  for (const run of [citations, landscape]) {
    const disabledEnv = { ...env, SEO_SAMPLE_SEARCH: "0", SEO_SAMPLE_AI: "0" };
    assert.equal((await run({ env: disabledEnv, fetchImpl })).status, "disabled");
    assert.equal(
      (await run({ env: { SEO_SAMPLE_SEARCH: "1", SEO_SAMPLE_AI: "1" }, fetchImpl })).status,
      "error",
    );
  }
  assert.equal(calls, 0);
  for (const run of [citations, landscape]) {
    const result = await run({ env, fetchImpl });
    assert.equal(result.status, "error");
    assert.doesNotMatch(JSON.stringify(result), /private-/);
  }
  assert.equal(calls, 2);
});

test("UK searches retain original rank and one domain per phrase, excluding own site from outreach", async () => {
  const requests = [];
  const fetchImpl = async (url, init) => {
    requests.push([new URL(url), init]);
    return Response.json({
      web: {
        results: [
          { url: "http://unsafe.example/business" },
          { url: "https://www.example.org/support?email=private#private", title: "Business support" },
          { url: "https://example.org/resources" },
          { url: "https://tryfigures.com/", title: "Business help" },
          { url: "https://user:private@credentials.example/resources" },
          { url: "https://blog.tryfigures.com/resources" },
        ],
      },
    });
  };
  const report = await landscape({ env, now, fetchImpl });
  assert.equal(report.status, "ok");
  assert.equal(requests.length, 3);
  for (const [url, init] of requests) {
    assert.equal(url.origin, "https://api.search.brave.com");
    assert.equal(url.searchParams.get("country"), "GB");
    assert.ok(url.searchParams.get("q").includes(market(now)));
    assert.equal(init.headers["X-Subscription-Token"], "private-brave");
    assert.equal(init.redirect, "error");
  }
  assert.deepEqual(
    report.results.filter((r) => r.domain === "example.org").map((r) => r.rank),
    [2, 2],
  );
  assert.equal(report.prospects.length, 1);
  assert.match(report.prospects[0].draft, /home-expense-calculator/);
  assert.doesNotMatch(JSON.stringify(report), /private|unsafe|credentials/);
});

test("a partially completed market search is explicit and retains earlier results", async () => {
  let requests = 0;
  const result = await landscape({
    env,
    now,
    fetchImpl: async () => {
      requests++;
      if (requests > 1) return new Response("private quota exceeded", { status: 429 });
      return Response.json({ web: { results: [{ url: "https://example.org/" }] } });
    },
  });
  assert.equal(result.status, "partial");
  assert.equal(result.results.length, 1);
  assert.doesNotMatch(JSON.stringify(result), /private/);
});

function answer(urls, searched = true) {
  return Response.json({
    status: "completed",
    output: [
      { type: "web_search_call", status: searched ? "completed" : "failed" },
      {
        type: "message",
        content: [
          {
            text: "PRIVATE text with a bare mention of tryfigures.com",
            annotations: urls.map((url) => ({ type: "url_citation", url })),
          },
        ],
      },
    ],
  });
}

test("sample a single completed web search and count actual URL citations only", async () => {
  const requests = [];
  const report = await citations({
    env,
    now,
    fetchImpl: async (url, init) => {
      requests.push([url, init]);
      return answer([
        "https://www.tryfigures.com/about?private",
        "https://www.tryfigures.com/about#private",
        "javascript:private",
        "https://secret:private@example.org",
      ]);
    },
  });
  assert.equal(requests.length, 1);
  const [[url, init]] = requests;
  assert.equal(url, "https://api.openai.com/v1/responses");
  const body = JSON.parse(init.body);
  assert.equal(body.model, "fake-model");
  assert.equal(body.store, false);
  assert.equal(body.tools[0].type, "web_search");
  assert.equal(body.max_tool_calls, 1);
  assert.ok(body.input.includes(market(now)));
  assert.equal(report.status, "ok");
  assert.equal(report.cited, true);
  assert.deepEqual(report.links, [{ url: "https://www.tryfigures.com/about", domain: "tryfigures.com" }]);
  assert.doesNotMatch(JSON.stringify(report), /private|secret/i);
});

test("differentiate third-party citations, no citations and missing web search", async () => {
  const sample = (urls, searched) => citations({ env, now, fetchImpl: async () => answer(urls, searched) });
  const other = await sample(["https://tryfigures.com.example.org/"]);
  assert.equal(other.status, "ok");
  assert.equal(other.cited, false);
  const uncited = await sample([]);
  assert.equal(uncited.status, "partial");
  assert.equal(uncited.cited, undefined);
  const failed = await sample(["https://tryfigures.com/"], false);
  assert.equal(failed.status, "error");
  assert.equal(failed.cited, undefined);
});
