import test from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  copyFileSync,
  readFileSync,
  writeFileSync,
  rmSync,
  existsSync,
} from "node:fs";
import { join } from "node:path";
import {
  DEFAULT_MODEL,
  openaiJson,
  fetchGovUkSources,
  filterTopics,
  requireEvidence,
  stripOpeningLabel,
  validatePost,
} from "../../scripts/seo/editorial.mjs";

const topic = {
  topic: "Explaining annual accounting for VAT",
  primaryKeyword: "VAT annual accounting",
  secondaryKeywords: ["annual VAT return"],
  category: "VAT",
};
const guidance = "https://www.gov.uk/vat-annual-accounting-scheme";
const html = "<main><h1>VAT annual accounting</h1>" + "Advice on the scheme for VAT. ".repeat(10) + "</main>";
const sources = [{ link: guidance }];
const post = {
  title: "Annual accounting for VAT",
  slug: "annual-accounting-for-vat",
  excerpt: "What to consider before you decide to join the annual accounting scheme.",
  body:
    "A practical guide.\n\n## How it works\n\n" +
    "A short example of what to consider. ".repeat(60) +
    "\n\n[Read the official guidance](" +
    guidance +
    ") or [discuss VAT](/services/vat).",
  heroImagePrompt: "A market stall in Surrey.",
};

test("editorial requests support model overrides, validated JSON and redacted failures", async () => {
  for (const model of [DEFAULT_MODEL, "alternative"]) {
    const out = await openaiJson([], {
      model,
      apiKey: "offline",
      fetchImpl: async (url, request) => {
        assert.equal(url, "https://api.openai.com/v1/chat/completions");
        const payload = JSON.parse(request.body);
        assert.equal(payload.model, model);
        assert.equal(payload.response_format.type, "json_object");
        assert.equal(payload.store, false);
        return Response.json({ choices: [{ finish_reason: "stop", message: { content: '{"ok":true}' } }] });
      },
    });
    assert.deepEqual(out, { ok: true });
  }
  const mock = (status, content) =>
    openaiJson([], { apiKey: "offline", fetchImpl: async () => Response.json(content, { status }) });
  await assert.rejects(
    mock(404, { message: "sensitive" }),
    (err) => /SEO_MODEL/.test(err.message) && !err.message.includes("sensitive"),
  );
  await assert.rejects(
    mock(200, { choices: [{ finish_reason: "length", message: { content: "{}" } }] }),
    /complete JSON/,
  );
  await assert.rejects(
    mock(200, { choices: [{ finish_reason: "stop", message: { content: "invalid" } }] }),
    /complete JSON/,
  );
});

test("topic candidates are scrubbed and deduplicated before use", () => {
  const candidates = [
    { ...topic, impressions: 100 },
    topic,
    { ...topic, primaryKeyword: "query@example.com" },
    { ...topic, topic: "Contact 01234 555 123", primaryKeyword: "test" },
    { ...topic, category: "Other" },
  ];
  assert.deepEqual(filterTopics(candidates, [], []), [{ ...topic, used: false }]);
  assert.deepEqual(filterTopics([topic], [topic], []), []);
  assert.deepEqual(filterTopics([topic], [], [topic.topic.toUpperCase()]), []);
  assert.deepEqual(filterTopics([{ ...topic, primaryKeyword: "query@example.com" }], [], []), []);
});

test("only use readable GOV.UK guidance, not just search results, redirects or foreign URLs", async () => {
  const urls = [];
  const found = await fetchGovUkSources(topic.primaryKeyword, async (url, options) => {
    assert.equal(options.redirect, "error");
    urls.push(url);
    if (url.includes("/api/search"))
      return Response.json({
        results: [
          { title: "Scheme", link: guidance },
          { title: "Dead", link: "/dead" },
          { title: "No content", link: "/empty" },
          { title: "External", link: "//elsewhere.example" },
          { title: "Misleading", link: "https://www.gov.uk.example/page" },
        ],
      });
    return url === guidance
      ? new Response(html, { headers: { "Content-Type": "text/html" } })
      : new Response("", { status: url.endsWith("/dead") ? 404 : 200 });
  });
  assert.equal(urls.length, 4);
  assert.deepEqual(
    found.map((s) => s.link),
    [guidance],
  );
  assert.match(found[0].description, /Advice on the scheme/);
  assert.deepEqual(
    await fetchGovUkSources("test", async () => {
      throw Error("timeout");
    }),
    [],
  );
  assert.throws(() => requireEvidence(topic, []), /GOV.UK/);
  const ordinary = {
    topic: "Simple bookkeeping",
    category: "Bookkeeping",
    primaryKeyword: "books",
    secondaryKeywords: [],
  };
  assert.doesNotThrow(() => requireEvidence(ordinary, []));
  assert.throws(() => requireEvidence(ordinary, [], "VAT rate"), /GOV.UK/);
});

test("remove editorial labels without affecting genuine opening prose", () => {
  for (const heading of [
    "Opening paragraph",
    "Opening paragraphs",
    "Opening paragraphs introducing the topic",
    "## Opening paragraphs",
    "**Opening paragraphs**",
  ]) {
    assert.equal(stripOpeningLabel(heading + "\r\n\r\n" + post.body), post.body);
  }
  const natural = "Opening paragraphs matter to business owners.";
  assert.equal(stripOpeningLabel(natural), natural);
});

test("checked inline citations only, no duplicate slugs, unsafe references or executable Markdown", () => {
  const verify = (changes, previous = "") => validatePost({ ...post, ...changes }, topic, sources, previous);
  verify({});
  for (const bad of [
    "[unsafe](javascript:alert)",
    "[unsafe](//example.org)",
    "[unsourced](https://www.gov.uk/unseen)",
    "[fake](/services/fake)",
    "![pixel](/services/vat)",
    "<script>",
    "${evil}",
    "[text][ref]",
    "www.example.org",
  ]) {
    assert.throws(() => verify({ body: post.body + " " + bad }));
  }
  assert.throws(
    () => verify({ body: post.body.replace("[Read the official guidance](" + guidance + ")", "text") }),
    /citation/,
  );
  assert.throws(() => verify({ slug: "../about" }), /metadata/);
  assert.throws(() => verify({}, 'slug: { current: "annual-accounting-for-vat" }'), /Duplicate/);
  assert.throws(() => verify({}, 'title: "ANNUAL ACCOUNTING FOR VAT"'), /Duplicate/);
});

// Execute the real CLI in a fresh, keyless fixture with every request intercepted.
test("generator fails closed before writing and then prepares one reviewable draft", (t) => {
  const cwd = mkdtempSync(join(process.cwd(), ".editor-test-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  mkdirSync(join(cwd, "scripts/seo"), { recursive: true });
  mkdirSync(join(cwd, "src/data"), { recursive: true });
  for (const file of ["scripts/generate-blog-post.mjs", "scripts/seo/editorial.mjs"]) {
    copyFileSync(new URL("../../" + file, import.meta.url), join(cwd, file));
  }
  const put = (file, bytes) => writeFileSync(join(cwd, file), bytes);
  const read = (file) => readFileSync(join(cwd, file), "utf8");
  const initial = "// GENERATED_IMPORTS\nexport const GENERATED_POSTS = [\n  // GENERATED_ENTRIES\n];\n";
  put("src/data/generated-posts.ts", initial);
  put("src/data/blog-posts.ts", '_id: "local-3"');
  put("scripts/blog-topics.json", "[]");
  put("topics.json", JSON.stringify([topic]));
  const mockRun = (fail) =>
    spawnSync(
      process.execPath,
      [
        "--input-type=module",
        "-e",
        `
    globalThis.fetch=async (url, options)=>{
      if (url.includes("/api/search")) return Response.json({results:${fail ? "[]" : JSON.stringify([{ title: topic.topic, link: guidance }])}});
      if (url === ${JSON.stringify(guidance)}) return new Response(${JSON.stringify(html)},{headers:{"content-type":"text/html"}});
      if (url !== "https://api.openai.com/v1/chat/completions" || JSON.parse(options.body).model !== "${DEFAULT_MODEL}") throw new Error("Unexpected request");
      return Response.json({choices:[{finish_reason:"stop",message:{content:JSON.stringify(${JSON.stringify({ ...post, body: "Opening paragraphs\n\n" + post.body, excerpt: "Literal $& and $' in a quote." })})}}]});
    };
    await import("./scripts/generate-blog-post.mjs");
  `,
      ],
      { cwd, env: { OPENAI_API_KEY: "offline", SEO_TOPICS_FILE: "topics.json" }, encoding: "utf8" },
    );
  const failed = mockRun(true);
  assert.equal(failed.status, 1);
  assert.match(failed.stderr, /GOV.UK/);
  assert.equal(read("src/data/generated-posts.ts"), initial);
  assert(!existsSync(join(cwd, "src/data/blog-post-bodies")));
  const result = mockRun(false);
  assert.equal(result.status, 0, result.stderr);
  assert(!result.stdout.includes(topic.primaryKeyword));
  assert.equal(read("scripts/blog-topics.json"), "[]");
  const manifest = read("src/data/generated-posts.ts");
  assert(manifest.includes('excerpt: "Literal $& and $\' in a quote."'));
  assert.equal(manifest.match(/GENERATED_ENTRIES/g).length, 1);
  assert(manifest.includes("body: bodyLocal4"));
  assert(Date.parse(manifest.match(/publishedAt: "([^"]+)"/)[1]) <= Date.now());
  assert.equal(read("src/data/blog-post-bodies/local-4.ts"), "export const body = `" + post.body + "`;\n");
});
