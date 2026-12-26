import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync, existsSync } from "node:fs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { execFileSync } from "node:child_process";
import { prepareDraft } from "../../scripts/seo/draft.mjs";

test("off by default and requires explicit credentials", async () => {
  assert.equal((await prepareDraft({ env: {} })).status, "disabled");
  assert.match((await prepareDraft({ env: { SEO_DRAFT: "1" } })).note, /OPENAI_API_KEY/);
});

test("offline CLI failures are private and its successful diff applies to a clean snapshot", async (t) => {
  const cwd = mkdtempSync(join(process.cwd(), ".draft-test-"));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const fromProject = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
  const put = (path, content) => writeFileSync(join(cwd, path), content);
  mkdirSync(join(cwd, "scripts/seo"), { recursive: true });
  mkdirSync(join(cwd, "src/data"), { recursive: true });
  put("scripts/seo/draft.mjs", fromProject("scripts/seo/draft.mjs"));
  put("scripts/seo/editorial.mjs", fromProject("scripts/seo/editorial.mjs"));
  put("src/data/blog-posts.ts", '_id: "local-5"');
  const manifest = "// GENERATED_IMPORTS\nexport const GENERATED_POSTS = [\n  // GENERATED_ENTRIES\n];\n";
  put("src/data/generated-posts.ts", manifest);
  put(
    "scripts/blog-topics.json",
    JSON.stringify([
      {
        topic: "Annual accounting",
        primaryKeyword: "annual VAT",
        secondaryKeywords: ["VAT"],
        category: "VAT",
        used: false,
      },
    ]),
  );
  const topic = {
    topic: "VAT scheme guide",
    primaryKeyword: "VAT scheme",
    secondaryKeywords: ["VAT"],
    category: "VAT",
  };
  const link = "https://www.gov.uk/vat-annual-accounting-scheme";
  const post = {
    title: "Guide to annual VAT accounting",
    slug: "annual-vat-guide",
    excerpt: "A guide for businesses.",
    heroImagePrompt: "A shop exterior.",
    body:
      "## VAT accounting\n\n" +
      "An example VAT guide. ".repeat(100).trim() +
      "\n\n[Our VAT services](/services/vat) and [guidance](" +
      link +
      ").",
  };
  // Preload only the isolated copy. Every possible network request is intercepted.
  put(
    "scripts/generate-blog-post.mjs",
    `
    if(process.env.FAL_KEY || process.env.GITHUB_TOKEN || process.env.HOME) throw Error("unexpected environment");
    fs.writeFileSync("unexpected.txt","outside allowlist");
    globalThis.fetch=async url=>{
      if(url.includes("/api/search")) return Response.json({results:process.env.SEO_MODEL==="missing" ? [] : [{title:"Scheme",link:${JSON.stringify(link)}}]});
      if(url===${JSON.stringify(link)}) return new Response("<main>"+"VAT accounting. ".repeat(24)+"</main>",{headers:{"content-type":"text/html"}});
      if(url!=="https://api.openai.com/v1/chat/completions") throw Error("unexpected request");
      if(process.env.SEO_MODEL==="retired") return Response.json({message:"private context"},{status:404});
      return Response.json({choices:[{finish_reason:"stop",message:{content:JSON.stringify(${JSON.stringify(post)})}}]});
    };
  ` + fromProject("scripts/generate-blog-post.mjs").replace(/^#!.*\n/, ""),
  );
  const isolated = await import(pathToFileURL(join(cwd, "scripts/seo/draft.mjs")));
  const env = {
    SEO_DRAFT: "1",
    OPENAI_API_KEY: "offline-key-for-test",
    FAL_KEY: "omitted",
    GITHUB_TOKEN: "omitted",
  };
  for (const [SEO_MODEL, expected] of [
    ["missing", /GOV.UK/],
    ["retired", /SEO_MODEL/],
  ]) {
    const result = await isolated.prepareDraft({ env: { ...env, SEO_MODEL } });
    assert.equal(result.status, "error");
    assert.match(result.note, expected);
    assert.doesNotMatch(JSON.stringify(result), /private context|offline-key|patch/);
  }
  const result = await isolated.prepareDraft({ env, topics: [topic] });
  assert.equal(result.status, "ok", result.note);
  assert.equal(result.title, post.title);
  assert.equal(result.body, post.body);
  assert.match(result.patch, /blog-post-bodies\/local-6\.ts/);
  assert.match(result.patch, /hero-image-prompts\/local-6\.txt/);
  assert.match(result.patch, /generated-posts\.ts/);
  assert.doesNotMatch(result.patch, /unexpected\.txt|topics\.json|offline-key|omitted/);
  assert.equal(readFileSync(join(cwd, "src/data/generated-posts.ts"), "utf8"), manifest);
  assert(!existsSync(join(cwd, "src/data/blog-post-bodies")));
  const options = {
    cwd,
    stdio: "pipe",
    env: { PATH: process.env.PATH, HOME: cwd, GIT_CONFIG_NOSYSTEM: "1" },
  };
  execFileSync("git", ["init", "-q", "--template="], options);
  execFileSync("git", ["apply", "--check", "-"], { ...options, input: result.patch });
  const queued = await isolated.prepareDraft({ env });
  assert.equal(queued.status, "ok", queued.note);
  assert.match(queued.patch, /scripts\/blog-topics\.json/);
  execFileSync("git", ["apply", "--check", "-"], { ...options, input: queued.patch });
});
