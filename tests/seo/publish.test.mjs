import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { DEFAULT_MODEL, validatePost } from "../../scripts/seo/editorial.mjs";

// All figures, providers and articles in these tests are fictitious.
const topic = { category: "VAT", topic: "Example accounting", primaryKeyword: "accounting scheme", secondaryKeywords: [] };
const page = "https://www.gov.uk/scheme";
const source = { link: page, description: "For this example only, the limit is £12,000 from 3 May 2026 at a rate of 27%. " + "A source for a business. ".repeat(10) };
const sample = {
  title: "Annual accounting explained",
  slug: "annual-accounting-example-fixture",
  excerpt: "How the accounting scheme works.",
  heroImagePrompt: "A shop exterior in Surrey.",
  body: "Opening prose.\n\n## What to check\n\n" + "Check the rules for your business. ".repeat(72) +
    "\n\nThe limit is **£12,000** from 3 May 2026 according to the [scheme guide](" + page + ")." +
    "\n\nGet help with [VAT](/services/vat) or [book a discovery call](/#book).",
};

test("automatic publication requires on-page evidence for figures, a booking link and clean copy", () => {
  const check = (body, other = {}) =>
    validatePost({ ...sample, body, ...other }, topic, [source], "", { publish: true });
  check(sample.body);
  check(sample.body.replace("£12,000", "27 per cent"));
  assert.throws(() => check(sample.body.replace("/#book", "/contact")), /booking/);
  assert.throws(() => check(sample.body + "\n\nPrimary keyword: annual accounts"), /instruction/);
  for (const figure of ["£13,000", "£12", "27 days", "27.5%", "twenty per cent", "27 pounds"]) {
    assert.throws(() => check(sample.body.replace("£12,000", figure)), /figure/);
  }
  assert.throws(() => check(sample.body.replace("3 May", "3 June")), /figure/);
  assert.throws(() => check(sample.body + "\n\nThis figure is 27%."), /figure/);
  assert.throws(() => check(sample.body, { excerpt: "The deduction is 29%." }), /figure/);
});

const manifest = "src/data/generated-posts.ts", queue = "scripts/blog-topics.json";
const generator = "scripts/generate-blog-post.mjs";
function sandbox(t) {
  const cwd = mkdtempSync(join(tmpdir(), "figures-publish-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const path = (file) => join(cwd, file);
  const read = (file) => readFileSync(path(file), "utf8");
  const put = (file, value) => writeFileSync(path(file), value);
  for (const file of [generator, "scripts/seo/editorial.mjs", queue, manifest, "src/data/blog-posts.ts"]) {
    mkdirSync(dirname(path(file)), { recursive: true });
    copyFileSync(new URL("../../" + file, import.meta.url), path(file));
  }
  put(queue, JSON.stringify(Array.from({ length: 6 }, (_, i) => ({ ...topic, topic: topic.topic + i, used: false }))));
  const next = 1 + Math.max(...[...read(manifest).matchAll(/_id: "local-(\d+)"/g)].map((m) => Number(m[1])));
  // Dates are pinned so this test works even on runners with different wall clocks.
  put(manifest, read(manifest).replace(/publishedAt: "[^"]+"/g, 'publishedAt: "2026-12-21T07:00:00.000Z"'));
  put("src/data/blog-posts.ts", read("src/data/blog-posts.ts").replace(/publishedAt: "[^"]+"/g, 'publishedAt: "2026-12-21T07:00:00.000Z"'));
  put("mock.mjs", `
    import fs from "node:fs";
    const RealDate = Date;
    globalThis.Date = class extends RealDate {
      constructor(...args) { super(...(args.length ? args : ["2026-12-28T07:02:01Z"])); }
    };
    globalThis.fetch = async (url, options) => {
      const scenario = process.env.SCENARIO;
      fs.appendFileSync("requests", url + "\\n");
      if (url.startsWith("https://www.gov.uk/api/search.json?"))
        return Response.json({results:[{ title: "Scheme", link: "/scheme" }]});
      if (url === ${JSON.stringify(page)})
        return new Response(${JSON.stringify("<main>" + source.description + "</main>")}, {status:scenario==="source" ? 404 : 200, headers:{"content-type":"text/html"}});
      if (url === "https://api.openai.com/v1/chat/completions") {
        const data = JSON.parse(options.body);
        if (data.model !== (process.env.SEO_MODEL || "${DEFAULT_MODEL}") || data.store !== false ||
            !data.messages[0].content.includes("/#book") || !data.messages[1].content.includes("www.gov.uk/scheme"))
          throw Error("Invalid model request");
        if (scenario === "provider") throw Error(process.env.OPENAI_API_KEY);
        return Response.json({choices:[{finish_reason:"stop",message:{content:process.env.POST}}]});
      }
      if (url === "https://queue.fal.run/fal-ai/flux/dev") {
        if (scenario === "fallback") return new Response(process.env.FAL_KEY, { status: 503 });
        return Response.json({status:"COMPLETED",status_url:"https://queue.fal.run/status",response_url:"https://queue.fal.run/result"});
      }
      if (url === "https://queue.fal.run/result") return Response.json({images:[{url:"https://cdn.fal.media/hero.jpg"}]});
      if (url === "https://cdn.fal.media/hero.jpg" && !options.headers) return new Response(Uint8Array.from([255,216,255,217]));
      throw Error("Unrecognised request");
    };
  `);
  function run(scenario = "", overrides = {}, article = sample) {
    const result = spawnSync(process.execPath, ["--import", "./mock.mjs", generator], {
      cwd, encoding: "utf8", timeout: 10_000, env: {
        GITHUB_ACTIONS: "true", GITHUB_REF: "refs/heads/main", OPENAI_API_KEY: "test-private-key",
        FAL_KEY: "test-private-key", SCENARIO: scenario, POST: JSON.stringify(article), ...overrides,
      },
    });
    assert.doesNotMatch(result.stdout + result.stderr, /test-private-key/);
    return result;
  }
  return { path, read, put, next, run };
}

test("main prepares one publishable article, updates its queue and skips same-day reruns", t => {
  const { path, read, next, run } = sandbox(t);
  const previous = read(manifest);
  const result = run();
  assert.equal(result.status, 0, result.stderr);
  const saved = read(manifest);
  assert.deepEqual(saved.match(/updatedAt:.*/g), previous.match(/updatedAt:.*/g));
  assert(saved.includes("2026-12-28T07:02:00.000Z"));
  assert(saved.includes('current: "' + sample.slug + '"'));
  assert(saved.includes('import { body as bodyLocal' + next + ' } from "./blog-post-bodies/local-' + next + '";'));
  assert(saved.includes("body: bodyLocal" + next));
  assert(saved.includes('/blog/generated/local-' + next + '.jpg'));
  assert(existsSync(path("public/blog/generated/local-" + next + ".jpg")));
  assert(read("scripts/hero-image-prompts/local-" + next + ".txt").includes(sample.heroImagePrompt));
  assert(read("src/data/blog-post-bodies/local-" + next + ".ts").includes(sample.body));
  assert.equal(JSON.parse(read(queue)).filter(t => t.used).length, 1);
  const calls = read("requests");
  assert.equal(run().status, 0);
  assert.equal(read("requests"), calls);
  assert.equal(read(manifest), saved);
});

test("catch-up fills only the next missed slot and uses the local hero if fal fails", t => {
  const { read, run } = sandbox(t);
  const result = run("fallback", { CATCH_UP: "1", SEO_MODEL: "offline-override" });
  assert.equal(result.status, 0, result.stderr);
  assert.match(read(manifest), /2026-12-23T09:00:00.000Z",\s+mainImage: "\/blog\/vat-[a-z-]+.jpg"/);
});

test("no writes or consumption on invalid sources, provider failures or unsupported figures", t => {
  const { path, read, run } = sandbox(t);
  const initial = read(manifest), topics = read(queue);
  assert.equal(run("", { GITHUB_REF: "refs/heads/other" }).status, 0);
  assert(!existsSync(path("requests")));
  assert.equal(run("source").status, 1);
  assert.doesNotMatch(read("requests"), /openai|fal.run/);
  assert.equal(run("provider").status, 1);
  assert.equal(run("", {}, { ...sample, body: sample.body.replace("£12,000", "£99,999") }).status, 1);
  assert.doesNotMatch(read("requests"), /fal.run/);
  assert.equal(read(manifest), initial);
  assert.equal(read(queue), topics);
  assert(!existsSync(path("src/data/blog-post-bodies")));
});
