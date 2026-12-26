// A single-use workspace keeps the site checkout, credentials and the review artifact separate.
import { execFile } from "node:child_process";
import { promisify } from "node:util";
import { copyFile, mkdir, mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const run = promisify(execFile);
const root = fileURLToPath(new URL("../../", import.meta.url));
const generator = "scripts/generate-blog-post.mjs";
const manifest = "src/data/generated-posts.ts";
const queue = "scripts/blog-topics.json";
const bodies = "src/data/blog-post-bodies";
const failure = (note) => ({ status: "error", note });

export async function prepareDraft({ env = process.env, topics = [] } = {}) {
  if (env.SEO_DRAFT !== "1") return { status: "disabled", note: "Article drafting is off." };
  if (!env.OPENAI_API_KEY?.trim()) return failure("Set the OPENAI_API_KEY secret to enable article drafts.");
  let cwd;
  try {
    cwd = await mkdtemp(join(tmpdir(), "figures-draft-"));
    for (const path of [manifest, queue, generator, "src/data/blog-posts.ts", "scripts/seo/editorial.mjs"]) {
      await mkdir(dirname(join(cwd, path)), { recursive: true });
      await copyFile(join(root, path), join(cwd, path));
    }
    // No inherited repository context, GitHub credentials, remote or global hooks.
    const git = async (...args) =>
      (
        await run("git", args, {
          cwd,
          timeout: 15_000,
          maxBuffer: 2_000_000,
          env: {
            PATH: process.env.PATH,
            HOME: cwd,
            GIT_CONFIG_NOSYSTEM: "1",
            GIT_CONFIG_GLOBAL: "/dev/null",
          },
        })
      ).stdout;
    await git("init", "-q", "--template=");
    await git("add", "--", manifest, queue);
    const base = (await git("write-tree")).trim();
    await writeFile(join(cwd, "topics.json"), JSON.stringify(topics));
    try {
      await run(process.execPath, [generator], {
        cwd,
        timeout: 330_000,
        maxBuffer: 512_000,
        env: {
          OPENAI_API_KEY: env.OPENAI_API_KEY,
          SEO_MODEL: env.SEO_MODEL || "",
          SEO_TOPICS_FILE: "topics.json",
        },
      });
    } catch (error) {
      const message = String(error.stderr || "");
      if (message.includes("OpenAI returned HTTP 404"))
        return failure("Model unavailable. Check SEO_MODEL and project access.");
      if (message.includes("No usable GOV.UK"))
        return failure("No usable GOV.UK citation for this draft. Review the guidance and retry.");
      if (message.includes("OpenAI returned HTTP 429")) return failure("Check OpenAI quota and rate limits.");
      if (/OpenAI returned HTTP (401|403)/.test(message))
        return failure("Check the OpenAI secret and project permissions.");
      return failure("Draft generation or editorial checks failed. No patch was created.");
    }

    const files = await readdir(join(cwd, bodies));
    const id = files.length === 1 && /^local-(\d+)\.ts$/.exec(files[0])?.[1];
    if (!id) return failure("Expected one draft article.");
    const bodyPath = bodies + "/local-" + id + ".ts";
    const promptPath = "scripts/hero-image-prompts/local-" + id + ".txt";
    const data = await readFile(join(cwd, manifest), "utf8");
    const entry = data.split('_id: "local-' + id + '",')[1];
    const title = JSON.parse(entry.match(/^\s*title: (".*"),$/m)[1]);
    const article = await readFile(join(cwd, bodyPath), "utf8");
    const body = article.match(/^export const body = `([\s\S]+)`;\s*$/)?.[1];
    if (!body || !title) return failure("Draft preview is incomplete.");
    const allowed = [manifest, queue, bodyPath, promptPath];
    await git("add", "--", ...allowed);
    const patch = await git(
      "diff",
      "--cached",
      "--binary",
      "--no-ext-diff",
      "--no-textconv",
      base,
      "--",
      ...allowed,
    );
    if (!patch || patch.includes(env.OPENAI_API_KEY)) return failure("Draft patch failed validation.");
    await git("read-tree", base);
    await writeFile(join(cwd, "review.patch"), patch);
    await git("apply", "--cached", "--check", "review.patch");
    return {
      status: "ok",
      note: "One unpublished draft. Review all claims, links and the publication date before applying.",
      patch,
      title,
      body,
    };
  } catch {
    return failure("Could not package the article. Check Git availability and the source files.");
  } finally {
    if (cwd) await rm(cwd, { recursive: true, force: true });
  }
}
