import test from "node:test";
import assert from "node:assert/strict";
import { inventory } from "../../scripts/seo/inventory.mjs";
import { collectGoogle } from "../../scripts/seo/search.mjs";
import { collect } from "../../scripts/seo/run.mjs";
import { render } from "../../scripts/seo/report.mjs";
import { collectBookings, pagesToReview } from "../../scripts/seo/bookings.mjs";
import { optimise } from "../../scripts/seo/optimise.mjs";
import { metadataIndex } from "../../src/lib/approved-seo.mjs";
import { landingTag, readTag } from "../../src/lib/booking-source.mjs";
import { articleTool, serviceTool, publicToolPaths } from "../../src/lib/tool-links.mjs";

const cases = [
  ["Switch accountants in the UK", "accountant-fees"],
  ["Cash flow forecast for small business UK", "cash-flow", "cash-flow-management"],
  ["How to read a profit and loss statement", "financial-health", "fractional-cfo"],
  ["Bank reconciliation in Xero", "bookkeeping-time", "bookkeeping-xero"],
  ["Tax deductible expenses for limited companies", "tax-savings", "statutory-accounts-tax"],
];

test("Articles and services point only to relevant public tools", () => {
  for (const [title, slug, service] of cases) {
    const path = "/tools/" + slug;
    assert.equal(articleTool(title)?.path, path);
    if (service) assert.equal(serviceTool(service)?.path, path);
  }
  assert.equal(articleTool("How to choose an accountant"), articleTool("Switching to a new accountant"));
  assert.equal(articleTool("Reclaiming VAT on business expenses UK"), undefined);
  assert.equal(articleTool("AML obligations for UK accountants"), undefined);
  assert.equal(serviceTool("unknown"), undefined);
});

test("Each public tool supports private reporting, attribution and reviewed metadata", () => {
  const paths = ["/tools", ...cases.map(([, slug]) => "/tools/" + slug)];
  const local = inventory(new Date("2026-12-26T12:00:00Z"));
  assert.deepEqual(new Set(publicToolPaths), new Set(paths));
  const tools = local.pages.filter((page) => page.category === "Free tool");
  assert.deepEqual(new Set(tools.map((tool) => tool.path)), new Set(paths.slice(1)));
  assert(tools.every((tool) => tool.title && tool.description));
  for (const path of paths) {
    assert.equal(local.paths.filter((value) => value === path).length, 1);
    const url = new URL("https://tryfigures.com" + path + "?amount=123&email=test#secret");
    const source = landingTag(url, "https://www.google.co.uk/", path);
    assert.equal(source, "figures:organic:" + path);
    assert.deepEqual(readTag(source, new Set(local.paths)), { path, channel: "organic" });
  }
  const { reviewFile } = optimise({ pages: paths.map((path) => ({ path })) }, []);
  assert.equal(metadataIndex(reviewFile).size, paths.length);
  for (const path of ["/tools/private", "/tools/cash-flow/report", "/tools/confirm/abc"]) {
    assert.equal(landingTag(new URL("https://tryfigures.com" + path), "", path), null);
    assert.equal(readTag("figures:direct:" + path, new Set([path])), null);
    assert.throws(() => metadataIndex([{ ...reviewFile[0], path }]));
  }
});

test("Compare page-only Google clicks with organic bookings on matching Pacific days across DST", async () => {
  const now = new Date("2026-04-01T06:59:59Z");
  const env = {
    GOOGLE_CLIENT_ID: "mock",
    GOOGLE_CLIENT_SECRET: "mock",
    GOOGLE_REFRESH_TOKEN: "mock",
    CAL_API_KEY: "mock",
  };
  const cash = "/tools/cash-flow";
  const tax = "/tools/tax-savings";
  const paths = [cash, tax, "/tools", "/blog"];
  const create = (uid, day, path, channel = "organic") => ({
    eventType: { slug: "discoverycall" },
    status: "accepted",
    uid,
    createdAt: day,
    bookingFieldsResponses: { figures_source: "figures:" + channel + ":" + path },
  });
  const start = create("start", "2026-03-01T08:00:00Z", cash);
  const fetchImpl = async (url, init) => {
    if (url.includes("oauth2.")) return Response.json({ access_token: "mock" });
    if (url.includes("searchAnalytics")) {
      const params = JSON.parse(init.body);
      if (params.dimensions.length > 1) return Response.json({ rows: [] });
      assert.deepEqual(params.dimensions, ["page"]);
      assert.equal(params.startDate, "2026-03-01");
      assert.equal(params.endDate, "2026-03-28");
      const page = (path, clicks) => ({ keys: ["https://tryfigures.com" + path], clicks });
      return Response.json({
        rows: [
          page("/blog", 19), page(cash, 20), page("/tools", 200), page(tax, 80),
          page("/private", 999), page("/x", 999), page(cash + "?email=private", 900),
        ],
      });
    }
    if (url.includes("urlInspection"))
      return Response.json({ inspectionResult: { indexStatusResult: { verdict: "PASS" } } });
    assert.equal(new URL(url).searchParams.get("afterCreatedAt"), "2026-03-01T00:00:00.000Z");
    return Response.json({
      status: "success",
      pagination: { hasMore: false },
      data: [
        create("before", "2026-03-01T07:59:59Z", cash),
        start, start,
        create("after", "2026-03-29T07:00:00Z", cash),
        create("middle", "2026-03-17T04:00:00Z", "/tools"),
        create("end", "2026-03-29T06:59:59Z", "/tools"),
        create("ad", "2026-03-12T08:08:08Z", tax, "paid"),
      ],
    });
  };
  const { search } = await collectGoogle({ now, env, paths, fetchImpl });
  const bookings = await collectBookings({ now, env, paths, fetchImpl });
  assert.equal(bookings.total, 4); // The usual trailing window stays independent.
  assert.deepEqual(pagesToReview(search, bookings), [
    { path: tax, clicks: 80, calls: 0 },
    { path: cash, clicks: 20, calls: 1 },
  ]);
  assert.doesNotMatch(JSON.stringify(search.pageClicks), /private|email/);
  for (const status of ["disabled", "error", "partial"]) {
    assert.equal(pagesToReview({ ...search, status }, bookings), null);
    assert.equal(pagesToReview(search, { ...bookings, status }), null);
  }
  assert.equal(pagesToReview({ ...search, pageClicks: null }, bookings), null);
  const sample = await collect({ now, env, fetchImpl, offline: true });
  assert.doesNotMatch(render(sample), /Search traffic and bookings/);
  const html = render({ ...sample, search, bookings, offline: false });
  assert.match(html, /Check the booking path on 2 pages/);
  assert.match(html, /Consent choices and missing tags can hide bookings/);
  assert.doesNotMatch(html, /Connect Search Console/);
});
