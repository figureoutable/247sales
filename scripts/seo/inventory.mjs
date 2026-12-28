import { readFileSync, existsSync } from "node:fs";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import Markdown from "react-markdown";
import remarkGfm from "remark-gfm";
import ts from "typescript";
import { publicPath } from "./search.mjs";

// Read the checked-in manifests as data. Never import or evaluate generated article code.
function records(file, name) {
  const tree = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
  function read(node) {
    if (ts.isStringLiteralLike(node)) return node.text;
    if (ts.isObjectLiteralExpression(node))
      return Object.fromEntries(
        node.properties
          .filter((p) => ts.isPropertyAssignment(p))
          .map((p) => [p.name.getText(), read(p.initializer)]),
      );
    if (ts.isAsExpression(node) || ts.isSatisfiesExpression(node)) return read(node.expression);
    if (ts.isArrayLiteralExpression(node)) return node.elements.map(read);
  }
  for (const stmt of tree.statements) {
    if (!ts.isVariableStatement(stmt)) continue;
    for (const decl of stmt.declarationList.declarations)
      if (decl.name.getText() === name && decl.initializer) return read(decl.initializer);
  }
  throw Error("Unrecognised content manifest " + file);
}

// Use the blog's Markdown parser so that bare URLs count, but inline code,
// images and link labels pointing at a different host do not.
export function hasGovLink(body) {
  if (!/gov\.uk/i.test(body)) return false;
  let found = false;
  renderToStaticMarkup(createElement(Markdown, {
    remarkPlugins: [remarkGfm],
    components: {
      a({ href }) {
        if (/^https:\/\/(?:www\.)?gov\.uk\//i.test(href || "")) found = true;
        return null;
      },
    },
  }, body));
  return found;
}

// The earliest posts share three files. Read their literal exports as data
// using the same restriction as for the individual article files.
function legacyBodies() {
  const bodies = new Map();
  for (const suffix of ["", "-remaining", "-batch2"]) {
    const file = "src/data/blog-post-bodies" + suffix + ".ts";
    const tree = ts.createSourceFile(file, readFileSync(file, "utf8"), ts.ScriptTarget.Latest, true);
    for (const stmt of tree.statements) {
      if (!ts.isVariableStatement(stmt)) continue;
      for (const decl of stmt.declarationList.declarations) {
        const match = /^bodyLocal(\d+)$/.exec(decl.name.getText());
        if (match && decl.initializer && ts.isStringLiteralLike(decl.initializer))
          bodies.set("local-" + match[1], decl.initializer.text);
      }
    }
  }
  return bodies;
}

export function inventory(now) {
  const posts = [
    ...records("src/data/blog-posts.ts", "LOCAL_BLOG_POSTS"),
    ...records("src/data/generated-posts.ts", "GENERATED_POSTS"),
  ];
  const towns = [
    ...records("src/data/locations-surrey-towns.ts", "SURREY_TOWN_PAGES"),
    ...records("src/data/locations-sw-towns.ts", "SW_LONDON_TOWN_PAGES"),
  ];
  const services = records("src/lib/constants.ts", "SERVICES");
  const pages = [],
    issues = [],
    seen = new Set();
  const year = now.getUTCFullYear() - (now.toISOString().slice(5, 10) < "04-06" ? 1 : 0);
  const flag = (path, code, message, severity = "low") => issues.push({ path, code, message, severity });
  const legacy = legacyBodies();
  let cleaned = 0;
  for (const p of posts) {
    if (Date.parse(p.publishedAt) > now.getTime()) continue;
    const path = "/blog/" + p.slug.current;
    if (!publicPath(path)) continue;
    if (seen.has(path)) flag(path, "duplicate", "Resolve duplicate article slugs.", "high");
    seen.add(path);
    const date = (p.updatedAt || p.publishedAt).slice(0, 10);
    pages.push({ path, title: p.title, description: p.excerpt || "", category: p.category, date });
    const file = "src/data/blog-post-bodies/" + p._id + ".ts";
    const body = legacy.get(p._id) ?? (/^local-\d+$/.test(p._id) && existsSync(file) ? records(file, "body") : "");
    if (/^Opening paragraphs?(?: introducing the topic)?\s*\n/i.test(body)) cleaned++;
    if (["Tax", "Compliance", "Payroll", "VAT"].includes(p.category) && date < year + "-04-06")
      flag(
        path,
        "source-review",
        "Last recorded update " + date + ". Check current guidance before reusing any rates or dates.",
        "medium",
      );
    if (!p.excerpt) flag(path, "missing-description", "Write an article description.", "medium");
    if (
      body &&
      ["Tax", "VAT", "Payroll"].includes(p.category) &&
      !hasGovLink(body)
    )
      flag(
        path,
        "citation",
        "Check official sources. No direct GOV.UK link in this article.",
        "medium",
      );
  }
  for (const t of towns)
    pages.push({
      path: "/locations/" + t.region + "/" + t.slug,
      title: t.metaTitle,
      description: t.metaDescription,
      category: "Local",
    });
  for (const s of services)
    pages.push({
      path: "/services/" + s.id,
      title: s.title,
      description: s.description,
      category: "Service",
    });
  for (const tool of records("src/lib/tools.ts", "tools"))
    pages.push({
      path: "/tools/" + tool.slug,
      title: tool.title,
      description: tool.description,
      category: "Free tool",
    });
  const known = [
    "/",
    "/tools",
    ...new Set(
      [...readFileSync("src/app/sitemap.ts", "utf8").matchAll(/\$\{BASE_URL\}(\/[a-z/-]+)\x60/g)].map(
        (m) => m[1],
      ),
    ),
    ...pages.map((p) => p.path),
  ];
  return {
    pages,
    issues,
    paths: known,
    articles: seen.size,
    towns: towns.length,
    services: services.length,
    cleaned,
  };
}

// The offline preview can also check the actual pre-rendered Next build.
// Dynamic routes (including individual posts) are deliberately omitted.
export async function inspectBuild(auditSite, now) {
  const root = ".next/server/app";
  const sitemap = root + "/sitemap.xml.body";
  if (!existsSync(sitemap))
    return {
      status: "disabled",
      note: "No local Next build was found. Only source files were inspected.",
      pages: [],
      issues: [],
    };
  const file = (path) => root + (path === "/" ? "/index" : path) + ".html";
  const result = await auditSite({
    now,
    env: { SEO_STATIC_CHECK: "1" },
    includePath: (path) => publicPath(path) === path && existsSync(file(path)),
    fetchImpl: async (url) => {
      const path = new URL(url).pathname;
      if (path === "/sitemap.xml") return new Response(readFileSync(sitemap));
      if (publicPath(path) !== path) throw Error("Invalid local page");
      return new Response(readFileSync(file(path)));
    },
  });
  result.note = "Local build only. Dynamic routes are excluded. " + result.note;
  return result;
}
