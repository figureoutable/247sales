import { mkdir, writeFile, rename, appendFile } from "node:fs/promises";
import { pathToFileURL } from "node:url";
import { inventory, inspectBuild } from "./inventory.mjs";
import { auditSite } from "./audit.mjs";
import { collectGoogle } from "./search.mjs";
import { collectBookings } from "./bookings.mjs";
import { outcomes } from "./outcomes.mjs";
import { editorialTopics, localDraft, landscape, citations } from "./discovery.mjs";
import { optimise } from "./optimise.mjs";
import { prepareDraft } from "./draft.mjs";
import { protect, requirePassphrase } from "./private.mjs";
import { render } from "./report.mjs";

export async function collect({
  env = process.env,
  offline = false,
  now = new Date(),
  fetchImpl = fetch,
} = {}) {
  // Preview mode must ignore *all* credentials and paid features, even on a configured machine.
  if (offline) env = { SEO_AUDIT_DISABLED: "1" };
  const local = inventory(now);
  const args = { env, now, paths: local.paths, fetchImpl };
  const [audit, { search, profile }, bookings, market, ai] = await Promise.all([
    offline ? inspectBuild(auditSite, now) : auditSite(args),
    collectGoogle(args),
    collectBookings(args),
    landscape(args),
    citations(args),
  ]);
  const topics = editorialTopics(search.rows);
  const draft =
    env.SEO_PENDING === "1"
      ? {
          status: "disabled",
          note: "A previous article is awaiting review. Open its draft artifact in GitHub Actions.",
        }
      : await prepareDraft({ env, topics });
  const pageMap = new Map((offline ? local.pages : []).map((p) => [p.path, p]));
  for (const page of audit.pages) pageMap.set(page.path, page);
  const optimisation = optimise({ pages: [...pageMap.values()], issues: audit.issues, rows: search.rows });
  return {
    now,
    offline,
    local,
    audit,
    search,
    profile,
    bookings,
    outcomes: outcomes(args),
    market,
    ai,
    topics,
    draft,
    optimisation,
    profileCopy: localDraft(now),
  };
}

export async function build({
  env = process.env,
  offline = false,
  fetchImpl = fetch,
  now = new Date(),
} = {}) {
  if (env.GITHUB_ACTIONS === "true" && !offline) requirePassphrase(env.SEO_REPORT_PASSWORD);
  const data = await collect({ env, offline, fetchImpl, now });
  const components = ["audit", "search", "profile", "bookings", "outcomes", "draft", "market", "ai"];
  const failures = components.filter(
    (key) =>
      data[key].status === "error" ||
      (data[key].status === "partial" &&
        (key !== "audit" || data.audit.issues.some((i) => i.severity === "high"))),
  );
  const critical = data.audit.issues.filter((issue) => issue.severity === "high").length;
  const summary = components.map((k) => k + " " + data[k].status).join(" · ");
  const html = render(data);
  const report = !offline && env.SEO_REPORT_PASSWORD ? await protect(html, env.SEO_REPORT_PASSWORD) : html;
  return { summary, failures, critical, report, hasDraft: data.draft.status === "ok" };
}

async function main() {
  const offline = process.argv.includes("--offline");
  const { summary, report, critical, hasDraft, failures } = await build({ offline });
  const name = offline ? "Figures-SEO-Preview" : "Figures-SEO";
  await mkdir(".seo", { recursive: true, mode: 0o700 });
  const file = ".seo/" + name + ".html";
  const temp = file + "." + process.pid + ".tmp";
  await writeFile(temp, report, { mode: 0o600, flag: "wx" });
  await rename(temp, file);
  console.log("Saved " + file + "\n" + summary);
  // The summary is public. Keep queries, draft text, outcomes and provider errors out.
  if (process.env.GITHUB_ACTIONS === "true" && !offline) {
    await appendFile(
      process.env.GITHUB_STEP_SUMMARY,
      "## Figures SEO\n\n" +
        summary +
        "\n\nHigh priority crawl findings: " +
        critical +
        ". Download the protected report to review details.\n",
    );
    await appendFile(process.env.GITHUB_OUTPUT, "ready=yes\ndraft=" + (hasDraft ? "yes" : "no") + "\n");
  }
  if (failures.length || critical) {
    console.warn("Review the private report for incomplete checks or high priority issues.");
    process.exitCode = 1;
  }
}
if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  main().catch(() => {
    console.error(
      "Report stopped. Check the project directory, dependencies and report password (24+ characters). No new report was released.",
    );
    process.exitCode = 1;
  });
}
