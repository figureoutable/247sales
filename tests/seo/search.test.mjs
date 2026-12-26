import test from "node:test";
import assert from "node:assert/strict";
import { collectGoogle, compare, publicPath, windows } from "../../scripts/seo/search.mjs";

const now = new Date("2026-04-01T06:59:59Z");
const env = {
  GOOGLE_CLIENT_ID: "example-client",
  GOOGLE_CLIENT_SECRET: "secret-test",
  GOOGLE_REFRESH_TOKEN: "refresh-test",
  GBP_LOCATION: "accounts/123/locations/456",
};
const site = "https://tryfigures.com";
const googleRow = (query, path, overrides = {}) => ({
  keys: [query, site + path],
  clicks: 1,
  impressions: 100,
  ctr: 0.01,
  position: 6,
  ...overrides,
});

test("28-day comparison uses the Pacific calendar through year, leap and DST boundaries", () => {
  assert.deepEqual(windows(now), [
    { startDate: "2026-03-01", endDate: "2026-03-28" },
    { startDate: "2026-02-01", endDate: "2026-02-28" },
  ]);
  assert.equal(windows(new Date("2026-04-01T07:00:00Z"))[0].endDate, "2026-03-29");
  assert.equal(windows(new Date("2027-01-01T07:59:59Z"))[0].startDate, "2026-12-01");
  assert.equal(windows(new Date("2027-01-01T08:00:00Z"))[0].startDate, "2026-12-02");
  assert.equal(windows(new Date("2024-03-01T05:00:00Z"))[0].startDate, "2024-01-30");
});

test("rank commercial, local, weak CTR and lost-click opportunities by query and page", () => {
  const phrase = "accountant guildford";
  const local = "/locations/surrey/guildford";
  const current = [
    googleRow("general guide", "/blog", { position: 25, ctr: 0.04 }),
    googleRow(phrase, "/about"),
    googleRow(phrase, local),
    googleRow("payroll help", "/services", { ctr: 0.04, position: 13 }),
  ];
  const rows = compare(current, [googleRow(phrase, local, { clicks: 7 })]);
  assert.equal(rows[0].path, local);
  assert.equal(rows[0].local && rows[0].commercial, true);
  assert.equal(rows[0].delta, -6);
  assert.match(rows[0].action, /lost links/);
  assert.equal(rows[1].path, "/about");
  assert.equal(rows[1].delta, null);
  assert.match(rows[1].action, /title/);
  assert.match(rows[2].action, /link from/);
  assert.equal(rows.at(-1).path, "/blog");
});

test("omit rare searches, contact details, URL parameters, foreign domains and invalid metrics", () => {
  const rows = compare(
    [
      googleRow("low volume", "/", { impressions: 9 }),
      googleRow("a@private.invalid", "/"),
      googleRow("phone 07123 456 789", "/"),
      googleRow("ref 123456", "/"),
      googleRow("valid query", "/?email=private"),
      googleRow("valid query", "/", { ctr: NaN }),
      googleRow("valid query", ".invalid/x"),
      googleRow("tax returns", "/about/", { impressions: 10 }),
    ],
    [],
  );
  assert.deepEqual(
    rows.map((r) => [r.query, r.path]),
    [["tax returns", "/about"]],
  );
  for (const url of [
    "//example.com/",
    "/blog#tracking",
    "/one//two",
    "/a%40private",
    null,
    "",
    "/admin",
    "/api/test",
    "/orders/1",
    "/services/12345678",
    "https://name@tryfigures.com/",
  ]) {
    assert.equal(publicPath(url), null);
  }
});

test("missing and failed credentials are isolated and never leaked", async () => {
  let calls = 0;
  const fetchImpl = async () => {
    calls++;
    return new Response("secret-test", { status: 401 });
  };
  const none = await collectGoogle({ env: {}, fetchImpl });
  assert.equal(none.search.status, "disabled");
  assert.equal(none.profile.status, "disabled");
  const missing = await collectGoogle({ env: { ...env, GOOGLE_CLIENT_ID: "" }, fetchImpl });
  assert.equal(missing.search.status, "error");
  assert.equal(calls, 0);
  const denied = await collectGoogle({ env, fetchImpl });
  assert.equal(calls, 1);
  assert.equal(denied.search.status, "error");
  assert.equal(denied.profile.status, "error");
  assert.doesNotMatch(JSON.stringify(denied), /secret-test|refresh-test/);
});

test("Google refresh, two final reporting windows, bounded inspection and aggregate-only profile", async () => {
  const sent = [];
  const fetchImpl = async (url, init) => {
    sent.push({ url, init });
    if (url.includes("oauth2.")) return Response.json({ access_token: "bearer-test" });
    if (url.includes("searchAnalytics")) {
      const current = JSON.parse(init.body).startDate === "2026-03-01";
      return Response.json({
        rows: [googleRow("vat service", "/services/vat", { clicks: current ? 2 : 5 })],
      });
    }
    if (url.includes("urlInspection")) {
      return Response.json({
        inspectionResult: { indexStatusResult: { verdict: "PASS", coverageState: "Indexed" } },
      });
    }
    return Response.json({ averageRating: 4.8, totalReviewCount: 17, reviews: [{ author: "private-name" }] });
  };
  const { search, profile } = await collectGoogle({
    env,
    fetchImpl,
    now,
    paths: ["/blog", "/about", "/contact", "/services", "/", "/locations", "//foreign.test"],
  });
  assert.equal(search.status, "ok");
  assert.equal(search.rows[0].delta, -3);
  assert.equal(search.index.length, 5);
  assert.equal(search.index[0].path, "/services/vat");
  assert.equal(new Set(search.index.map((row) => row.path)).size, 5);
  assert.equal(profile.status, "ok");
  assert.equal(profile.count, 17);
  assert.equal(profile.stars, 4.8);
  assert.doesNotMatch(JSON.stringify({ search, profile }), /private-name|bearer-test|refresh-test/);
  assert.equal(sent[0].init.body.get("grant_type"), "refresh_token");
  assert.equal(sent[0].init.body.get("refresh_token"), env.GOOGLE_REFRESH_TOKEN);
  assert.equal(sent.length, 9);
  for (const { url, init } of sent.slice(1)) {
    assert.equal(init.headers.Authorization, "Bearer bearer-test");
    assert.equal(init.redirect, "error");
    if (url.includes("searchAnalytics")) {
      const body = JSON.parse(init.body);
      assert.equal(body.dataState, "final");
      assert.deepEqual(body.dimensions, ["query", "page"]);
    }
    if (url.includes("urlInspection")) assert.ok(JSON.parse(init.body).inspectionUrl.startsWith(site + "/"));
  }
  assert.equal(new URL(sent.at(-1).url).searchParams.get("fields"), "averageRating,totalReviewCount");
});

test("an inspection failure preserves the rankings and a profile failure stays separate", async () => {
  const fetchImpl = async (url) => {
    if (url.includes("oauth2.")) return Response.json({ access_token: "fake" });
    if (url.includes("searchAnalytics")) return Response.json({ rows: [googleRow("tax accountant", "/")] });
    return new Response("private failure", { status: 403 });
  };
  const { search, profile } = await collectGoogle({ env, now, fetchImpl });
  assert.equal(search.status, "partial");
  assert.equal(search.rows.length, 1);
  assert.equal(profile.status, "error");
  assert.doesNotMatch(JSON.stringify({ search, profile }), /private failure/);
});
