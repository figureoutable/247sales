import test from "node:test";
import assert from "node:assert/strict";
import { auditSite } from "../../scripts/seo/audit.mjs";

const root = "https://tryfigures.com";
function html(path, { title = path, description = path, head = "", body = "" } = {}) {
  return (
    "<title>" +
    title +
    '</title><meta content="' +
    description +
    '" name="description">' +
    '<link href="' +
    root +
    path +
    '" rel="canonical">' +
    head +
    "<h1>Figures</h1>" +
    body
  );
}
function fixture(routes, paths = Object.keys(routes)) {
  const calls = [];
  const fetchImpl = async (url, options) => {
    const target = new URL(url);
    assert.equal(target.origin, root);
    assert.equal(options.redirect, "manual");
    assert.ok(options.signal instanceof AbortSignal);
    assert.equal(target.search + target.hash, "");
    const path = target.pathname;
    calls.push(path);
    if (path === "/sitemap.xml") {
      return new Response(
        "<urlset>" + paths.map((p) => "<url><loc>" + root + p + "</loc></url>").join("") + "</urlset>",
      );
    }
    if (!Object.hasOwn(routes, path)) return new Response("missing", { status: 404 });
    return typeof routes[path] === "function" ? routes[path]() : new Response(routes[path]);
  };
  return { fetchImpl, calls, env: {} };
}

test("Complete crawl decodes page metadata and checks links, title uniqueness and orphan pages", async () => {
  const f = fixture({
    "/": html("/", {
      title: "Accounts &amp; Tax",
      body: '<a href="/a?utm_id=12#contact">See A</a><a href="/a">A again</a><svg><title>Icon</title></svg>',
    }),
    "/a": html("/a", { title: "Accounts &amp; Tax", body: '<a href="/">Home</a>' }),
    "/b": html("/b", { body: '<a href="#self">Self</a>' }),
  });
  const result = await auditSite(f);
  assert.equal(result.status, "ok");
  assert.deepEqual(
    result.issues.map((i) => [i.path, i.code]),
    [
      ["/b", "orphan"],
      ["/a", "duplicate-title"],
    ],
  );
  assert.equal(result.pages[0].title, "Accounts & Tax");
  assert.equal(result.pages[1].inbound, 1);
  assert.equal(f.calls.length, 4);
});

test("Only requests public Figures paths, never follows redirects, and identifies broken links", async () => {
  const ignore = [
    "https://other.example/a",
    "//other.example/",
    "https://user@tryfigures.com/p",
    "/api/contact",
    "/_next/a",
    "/b/../admin",
    "/%2e%2e/api",
    "/private/account",
    "/assets/a.pdf",
    "mailto:me@example.org",
  ];
  const body = [...ignore, "/missing", "/out", "/tool"]
    .map((href) => '<a href="' + href + '">Link</a>')
    .join("");
  const f = fixture(
    {
      "/": html("/", { body }),
      "/out": () => Response.redirect("https://other.example/", 302),
      "/tool": html("/tool"),
    },
    ["/"],
  );
  const result = await auditSite(f);
  assert.deepEqual(f.calls.sort(), ["/sitemap.xml", "/", "/missing", "/out", "/tool"].sort());
  assert.equal(result.status, "partial");
  assert.ok(
    result.issues.some((i) => i.code === "broken-link" && i.path === "/" && i.message.includes("/missing")),
  );
  assert.ok(result.issues.some((i) => i.code === "missing-sitemap" && i.path === "/tool"));
  assert.ok(!JSON.stringify(result).includes("other.example"));
});

test("Flags missing metadata, malformed structured data, index conflicts and local mismatches", async () => {
  const town = "/locations/surrey/woking";
  const rich = "/locations/south-west-london/kingston-upon-thames";
  const f = fixture({
    "/": html("/", { body: '<a href="' + rich + '">Kingston</a>' }),
    [town]: html(town, { title: "Accountants", head: '<meta name="robots" content="noindex, follow">' }),
    [rich]: html(rich, {
      title: "Accountants in Kingston upon Thames",
      body: '<script type="application/ld+json">{"@graph":[{"@type":"LocalBusiness","name":"Figures","telephone":"023","address":{},"areaServed":{"name":"Kingston upon Thames"}}]}</script>',
    }),
    "/blog/tax": () =>
      new Response('<script type="application/ld+json">invalid</script>', {
        headers: { "X-Robots-Tag": "noindex" },
      }),
  });
  const { issues } = await auditSite(f);
  const found = (path, code) => issues.some((i) => i.path === path && i.code === code);
  for (const code of ["noindex", "local-business", "local-title", "local-area"])
    assert.ok(found(town, code), code);
  for (const code of [
    "noindex",
    "heading",
    "missing-title",
    "missing-description",
    "canonical",
    "invalid-jsonld",
    "article-schema",
  ])
    assert.ok(found("/blog/tax", code), code);
  assert.ok(!issues.some((i) => i.path === rich));
});

test("Respects the daily limit and rotates the sample without making unsupported orphan claims", async () => {
  const f = fixture({ "/": html("/"), "/a": html("/a"), "/b": html("/b") });
  const sample = (date) => auditSite({ ...f, env: { SEO_AUDIT_LIMIT: "2" }, now: new Date(date) });
  const first = await sample("2026-12-25"),
    second = await sample("2026-12-26");
  assert.equal(first.status, "partial");
  assert.equal(first.pages.length, 2);
  assert.equal(new Set([...first.pages, ...second.pages].map((p) => p.path)).size, 3);
  assert.ok(!first.issues.some((i) => i.code === "orphan"));
});
test("Aborts on throttling and safely handles unavailable or oversized responses", async () => {
  const f = fixture({
    "/": () => new Response("", { status: 429 }),
    "/a": "x".repeat(2 * 1024 * 1024 + 1),
    "/b": html("/b"),
    "/c": html("/c"),
  });
  const report = await auditSite(f);
  assert.equal(report.status, "partial");
  assert.equal(f.calls.length, 4);
  assert.ok(report.issues.some((i) => i.path === "/a" && i.code === "fetch"));
  const fetchImpl = async () => {
    throw new Error("secret");
  };
  const unavailable = await auditSite({ fetchImpl, env: {} });
  assert.equal(unavailable.status, "error");
  assert.ok(!JSON.stringify(unavailable).includes("secret"));
  assert.equal((await auditSite({ env: { SEO_AUDIT_DISABLED: "1" }, fetchImpl })).status, "disabled");
});
