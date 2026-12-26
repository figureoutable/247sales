import { parse } from "parse5";
import { setTimeout as wait } from "node:timers/promises";

const ORIGIN = "https://tryfigures.com";
const MAX_BYTES = 2 * 1024 * 1024;

// Crawl only public, same-origin, human-facing page paths. Never keep query strings.
function pagePath(href, base = "/") {
  if (!href?.trim()) return null;
  try {
    const url = new URL(href, ORIGIN + base);
    if (url.origin !== ORIGIN || url.username || url.password) return null;
    const path = url.pathname.replace(/\/+$/, "") || "/";
    if (
      !/^\/[a-z0-9/_-]{0,200}$/i.test(path) ||
      path.includes("//") ||
      /^\/(?:api|studio|admin|_next|private|login|logout)(?:\/|$)/i.test(path)
    )
      return null;
    return path;
  } catch {
    return null;
  }
}

async function boundedText(response) {
  const reader = response.body?.getReader();
  if (!reader) return "";
  const parts = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BYTES) throw new Error("Page exceeds size limit");
      parts.push(value);
    }
    return Buffer.concat(parts).toString();
  } finally {
    await reader.cancel().catch(() => {});
  }
}

function inspect(path, body, robots, report) {
  const links = new Set(),
    schema = [],
    canonicals = [];
  const stack = [parse(body)];
  let title = "",
    description = "",
    headings = 0;
  while (stack.length) {
    const node = stack.pop();
    if (node.childNodes) stack.push(...node.childNodes);
    const attr = (name) => node.attrs?.find((a) => a.name === name)?.value || "";
    const text = () =>
      node.childNodes
        .map((n) => n.value || "")
        .join("")
        .trim();
    switch (node.tagName) {
      case "title":
        if (node.namespaceURI.endsWith("xhtml")) title = text();
        break;
      case "h1":
        headings++;
        break;
      case "meta":
        if (attr("name").toLowerCase() === "description") description = attr("content").trim();
        if (/^(robots|googlebot)$/i.test(attr("name"))) robots += " " + attr("content");
        break;
      case "link":
        if (/\bcanonical\b/i.test(attr("rel"))) canonicals.push(attr("href"));
        break;
      case "a": {
        const next = pagePath(attr("href"), path);
        if (next && next !== path) links.add(next);
        break;
      }
      case "script":
        if (attr("type").toLowerCase() === "application/ld+json") {
          try {
            for (const obj of [JSON.parse(text())].flat()) {
              if (obj) schema.push(obj, ...[obj["@graph"]].flat().filter(Boolean));
            }
          } catch {
            report("invalid-jsonld", "Repair invalid JSON in structured data.");
          }
        }
    }
  }
  const typed = (...types) => schema.find((obj) => types.some((t) => [obj["@type"]].flat().includes(t)));
  const noindex = /\b(noindex|none)\b/i.test(robots);
  const canonical = canonicals.length === 1 && pagePath(canonicals[0], path) === path;
  if (noindex) report("noindex", "Resolve the conflict between this sitemap entry and noindex.", "high");
  if (!canonical) report("canonical", "Check that the page has one self-referencing canonical URL.");
  if (!title) report("missing-title", "Add a unique page title.", "high");
  if (!description) report("missing-description", "Write a page-specific search description.");
  if (headings !== 1) report("heading", "Check the main heading. Found " + headings + " H1 elements.", "low");
  if (path.startsWith("/blog/") && !typed("Article", "BlogPosting"))
    report("article-schema", "Add article structured data matching the visible post.");
  const town = path.match(/^\/locations\/[^/]+\/([^/]+)$/)?.[1];
  if (town) {
    const local = typed("LocalBusiness", "AccountingService");
    const normal = (value) =>
      String(value ?? "")
        .toLowerCase()
        .replace(/[- ]+/g, " ");
    if (!local?.name || !local.address || !local.telephone)
      report("local-business", "Check the business name, address and telephone in local structured data.");
    if (![local?.areaServed].flat().some((v) => normal(v?.name ?? v).includes(normal(town))))
      report("local-area", "Align the service area with the town on this page.");
    if (!normal(title).includes(normal(town)))
      report("local-title", "Check that the title identifies this town.", "low");
  }
  return {
    path,
    title: title.slice(0, 180),
    description: description.slice(0, 360),
    links,
    noindex,
    canonical,
  };
}

export async function auditSite({
  fetchImpl = fetch,
  env = process.env,
  now = new Date(),
  includePath = () => true,
} = {}) {
  const pages = [],
    issues = [];
  const result = (status, note) => ({ status, note, pages, issues });
  const flag = (path, code, message, severity = "medium") => issues.push({ path, code, message, severity });
  if (env.SEO_AUDIT_DISABLED === "1") return result("disabled", "Website checks disabled.");
  const limit = Math.min(400, Math.max(1, Math.floor(Number(env.SEO_AUDIT_LIMIT) || 225)));
  const deadline = AbortSignal.timeout(180_000);
  let throttled = false;
  async function get(path) {
    const response = await fetchImpl(ORIGIN + path, {
      redirect: "manual",
      headers: { "user-agent": "FiguresSEO/1.0 (+https://tryfigures.com/contact)" },
      signal: AbortSignal.any([deadline, AbortSignal.timeout(10_000)]),
    });
    if (response.status === 429 || response.status === 503) throttled = true;
    if (!response.ok) {
      await response.body?.cancel();
      return { status: response.status };
    }
    return {
      status: response.status,
      body: await boundedText(response),
      robots: response.headers.get("x-robots-tag") || "",
    };
  }

  const paths = new Set();
  try {
    const { body } = await get("/sitemap.xml");
    if (!body?.includes("<urlset"))
      return result(
        "error",
        "Expected a public XML URL set at /sitemap.xml. Check its status and any redirects.",
      );
    for (const [, href] of body.matchAll(/<loc>\s*([^<]+?)\s*<\/loc>/gi)) {
      const path = pagePath(href);
      if (path && includePath(path)) paths.add(path);
    }
  } catch {
    return result("error", "Could not read /sitemap.xml. Check site availability and response size.");
  }
  if (!paths.size) return result("error", "No eligible Figures pages in the sitemap.");
  if (!paths.has("/")) flag("/", "missing-home", "Add the canonical homepage to the sitemap.");

  // Rotate coverage when the sitemap is larger than the daily request budget.
  const ordered = [...paths].sort();
  const start = ordered.length > limit ? (Math.floor(now.getTime() / 86400000) * limit) % ordered.length : 0;
  const sample = ordered.slice(start).concat(ordered.slice(0, start)).slice(0, limit);
  const sources = new Map(),
    broken = new Set(),
    entries = new Map();
  let failed = 0;
  async function visit(path) {
    try {
      const { status, body, robots } = await get(path);
      if (!body) {
        if (status === 404 || status === 410) broken.add(path);
        flag(
          path,
          "http",
          "Check the URL. HTTP " + status + (status < 400 ? " (redirect or empty response)." : "."),
          status >= 400 ? "high" : "medium",
        );
        failed++;
        return;
      }
      const listed = paths.has(path);
      const page = inspect(path, body, robots, (...args) => {
        if (listed) flag(path, ...args);
      });
      if (!listed && !page.noindex && page.canonical)
        flag(
          path,
          "missing-sitemap",
          "Review this linked, indexable page for inclusion in the sitemap.",
          "low",
        );
      entries.set(path, page);
      for (const target of page.links) {
        if (!sources.has(target)) sources.set(target, new Set());
        sources.get(target).add(path);
      }
    } catch {
      failed++;
      flag(path, "fetch", "Could not read this page. Check availability and response size.", "high");
    }
  }
  async function crawl(batch) {
    for (let i = 0; i < batch.length; i += 3) {
      if (deadline.aborted || throttled) break;
      if (fetchImpl === fetch) await wait(750);
      await Promise.all(batch.slice(i, i + 3).map(visit));
    }
  }
  await crawl(sample);
  const extra = [...sources.keys()].filter((path) => !paths.has(path) && includePath(path)).sort();
  await crawl(extra.slice(0, 24));
  const partial =
    throttled || deadline.aborted || failed > 0 || sample.length < paths.size || extra.length > 24;
  for (const target of broken) {
    const from = [...(sources.get(target) || [])].sort();
    if (from.length)
      flag(
        from[0],
        "broken-link",
        "Repair the link to " + target + (from.length > 1 ? " on " + from.length + " pages." : "."),
        "high",
      );
  }
  const seen = { title: new Map(), description: new Map() };
  for (const path of [...entries.keys()].sort()) {
    const { title, description, links } = entries.get(path);
    const inbound = sources.get(path)?.size || 0;
    pages.push({ path, title, description, inbound, outbound: links.size });
    if (!partial && !env.SEO_STATIC_CHECK && path !== "/" && !inbound)
      flag(path, "orphan", "No incoming page links found in this crawl. Add a relevant link.");
    for (const [key, value] of Object.entries({ title, description })) {
      const text = value.toLowerCase().replace(/\s+/g, " ");
      if (!text) continue;
      if (seen[key].has(text))
        flag(path, "duplicate-" + key, "Same " + key + " as " + seen[key].get(text) + ".", "low");
      else seen[key].set(text, path);
    }
  }
  const rank = { high: 0, medium: 1, low: 2 };
  issues.sort((a, b) => rank[a.severity] - rank[b.severity] || a.path.localeCompare(b.path));
  const count = sample.filter((p) => entries.has(p)).length;
  const note = count + " of " + paths.size + " sitemap pages read. " + issues.length + " findings.";
  return result(
    !count ? "error" : partial ? "partial" : "ok",
    note + (throttled ? " Paused on HTTP 429 or 503." : ""),
  );
}
