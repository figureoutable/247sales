import { readFileSync } from "node:fs";
import { pagesToReview } from "./bookings.mjs";

const css = readFileSync(new URL("./report.css", import.meta.url), "utf8");
const esc = (v) =>
  String(v ?? "—")
    .replaceAll("&", "&amp;")
    .replaceAll('"', "&quot;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const gbp = (v) => "£" + v.toLocaleString("en-GB");
const link = (url, label) => {
  try {
    const href = new URL(url, "https://tryfigures.com");
    if (href.protocol === "https:" && !href.username && !href.password)
      return (
        '<a rel="noreferrer noopener" target="_blank" href="' +
        esc(href.href) +
        '">' +
        esc(label || url) +
        "</a>"
      );
  } catch {
    /* Plain text only */
  }
  return esc(label || url);
};
const badge = (s) =>
  '<span class="tag ' +
  esc(s) +
  '">' +
  esc(
    {
      ok: "Ready",
      disabled: "Off",
      error: "Check setup",
      partial: "Partial",
      high: "High",
      medium: "Review",
      low: "Low",
    }[s] || s,
  ) +
  "</span>";
const card = (title, sub, body) =>
  '<div class="card"><h2>' + esc(title) + "</h2><p>" + esc(sub) + "</p>" + body + "</div>";
const metrics = (items) =>
  '<div class="metrics">' +
  items.map(([l, v]) => "<div><span>" + esc(l) + "</span><strong>" + esc(v) + "</strong></div>").join("") +
  "</div>";
const row = (title, sub, extra) =>
  '<div class="row"><div><b>' + esc(title) + "</b><p>" + esc(sub) + "</p></div>" + extra + "</div>";
const go = (id, label) =>
  '<button type="button" class="text-button" data-view="' + id + '">' + esc(label) + "</button>";
const download = (name, text, label) =>
  '<a class="download" download="' +
  name +
  '" href="data:application/octet-stream;base64,' +
  Buffer.from(text).toString("base64") +
  '">' +
  esc(label) +
  "</a>";
const delta = (d) => (d == null ? "—" : (d > 0 ? "+" : "") + d);
function table(title, sub, cols, rows) {
  const filter =
    rows.length > 5
      ? '<input type="search" aria-label="Search ' + esc(title) + '" placeholder="Filter rows…">'
      : "";
  const inner = rows.length
    ? '<div class="scroll"><table><thead><tr>' +
      cols.map((t) => '<th scope="col">' + esc(t) + "</th>").join("") +
      "</tr></thead><tbody>" +
      rows.map((cells) => "<tr>" + cells.map((x) => "<td>" + x + "</td>").join("") + "</tr>").join("") +
      '</tbody></table></div><p class="none" hidden>No matching rows.</p>'
    : "";
  return (
    '<div class="card"><div class="head"><div><h2>' +
    esc(title) +
    "</h2><p>" +
    esc(sub) +
    "</p></div>" +
    filter +
    "</div>" +
    inner +
    "</div>"
  );
}

function controls() {
  function show(id) {
    document.querySelectorAll("main>section").forEach((s) => (s.hidden = s.id !== id));
    document
      .querySelectorAll("nav button")
      .forEach((b) => b.setAttribute("aria-pressed", String(b.dataset.view === id)));
    const current = document.querySelector("nav [aria-pressed=true]");
    current.focus({ preventScroll: true });
    current.scrollIntoView({ block: "nearest", inline: "nearest" });
    window.scrollTo(0, 0);
  }
  document
    .querySelectorAll("[data-view]")
    .forEach((b) => b.addEventListener("click", () => show(b.dataset.view)));
  document.querySelectorAll("input[type=search]").forEach((input) => {
    input.addEventListener("input", () => {
      const box = input.closest(".card");
      const words = input.value.toLowerCase().trim().split(/\s+/);
      let matches = 0;
      box.querySelectorAll("tbody tr").forEach((tr) => {
        tr.hidden = !words.every((word) => tr.textContent.toLowerCase().includes(word));
        if (!tr.hidden) matches++;
      });
      box.querySelector(".none").hidden = matches > 0;
    });
  });
}

function activity(data, now) {
  const months = Array.from({ length: 6 }, (_, i) => {
    const date = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + i - 5, 1));
    const key = date.toISOString().slice(0, 7);
    return {
      name: date.toLocaleString("en-GB", { month: "short", timeZone: "UTC" }),
      n: data.pages.filter((p) => p.date?.startsWith(key)).length,
    };
  });
  const peak = Math.max(1, ...months.map((m) => m.n));
  const bars = months
    .map(({ name, n }) => {
      const h = (78 * n) / peak;
      return (
        '<div><i style="height:' +
        h +
        '%"></i><span style="bottom:' +
        (h + 2) +
        '%">' +
        n +
        "</span><em>" +
        name +
        "</em></div>"
      );
    })
    .join("");
  return (
    '<div class="hero"><div><strong class="big">' +
    data.articles +
    "</strong><h2>Articles in the site</h2><p>Plus " +
    data.services +
    " service pages and " +
    data.towns +
    ' town pages.</p></div><div><b>Articles by date</b><div class="plot">' +
    bars +
    '</div><p class="small">Published or updated · Last six months</p></div></div>'
  );
}

export function render(data) {
  const { now, local, audit, search, profile, market, ai, bookings, outcomes, optimisation, draft, offline } =
    data;
  const date = new Date(now);
  const issues = [...audit.issues, ...local.issues];
  const outdated = local.issues.filter((i) => i.code === "source-review").length;
  const severe = audit.issues.filter((i) => i.severity === "high").length;
  const statuses = [
    ["Website crawl", audit],
    ["Search Console", search],
    ["Bookings", bookings],
    ["Client outcomes", outcomes],
    ["Editorial workflow", draft],
    ["Business Profile", profile],
    ["Competitor search", market],
    ["AI citations", ai],
  ];
  const tabs = ["Overview", "Search", "Site health", "Content", "Local & links", "Bookings", "Connections"];
  const ids = ["overview", "search", "health", "content", "local", "leads", "connections"];
  const changes = optimisation.suggestions;
  const reviews = pagesToReview(search, bookings);
  const tasks = [
    ...(reviews?.length
      ? [
          row(
            "Check the booking path on " + reviews.length + (reviews.length === 1 ? " page" : " pages"),
            "These pages attracted at least 20 Google clicks and at most one tracked organic booking each.",
            go("leads", "Review"),
          ),
        ]
      : []),
    ...(severe
      ? [
          row(
            severe + " priority website findings",
            "Check broken pages and indexing risks.",
            go("health", "Inspect"),
          ),
        ]
      : []),
    ...(draft.status === "ok"
      ? [row("A draft is ready", "Check facts, sources and wording.", go("content", "Read"))]
      : []),
    ...(outdated
      ? [
          row(
            outdated + " articles to review",
            "Check these older articles against current guidance.",
            go("health", "Review"),
          ),
        ]
      : []),
    row(
      changes.length + " search previews to check",
      "Review title and description changes.",
      go("content", "Open"),
    ),
    ...(["ok", "partial"].includes(search.status)
      ? [
          row(
            search.rows.length ? "Explore search opportunities" : "Review search coverage",
            search.rows.length ? "See which pages could attract more clicks." : "No query pairs met the reporting threshold.",
            go("search", "Explore"),
          ),
        ]
      : [
          row(
            "Connect Search Console",
            "Use real search terms to set priorities.",
            go("connections", "Setup"),
          ),
        ]),
  ].join("");
  const section = [];
  section.push(
    '<div class="grid">' +
      activity(local, date) +
      card("Next actions", "", tasks) +
      "</div>" +
      metrics([
        ["Pages checked", audit.status === "disabled" ? null : audit.pages.length],
        [
          "Queries to review",
          search.status === "ok" || search.status === "partial"
            ? new Set(search.rows.map((r) => r.query)).size
            : null,
        ],
        ["Calls booked · 28 days", ["ok", "partial"].includes(bookings.status) ? bookings.total : null],
        ["New monthly fees", outcomes.status === "ok" ? gbp(outcomes.mrr) : null],
      ]) +
      table(
        "Recent articles",
        offline
          ? "Repository snapshot. Live traffic and bookings are disconnected."
          : "From the repository. Publication on the live domain is checked separately.",
        ["Article", "Category", "Last recorded date"],
        local.pages
          .filter((p) => p.date)
          .sort((a, b) => b.date.localeCompare(a.date))
          .slice(0, 5)
          .map((p) => [link(p.path, p.title), esc(p.category), esc(p.date)]),
      ),
  );
  const range = search.ranges[0];
  section.push(
    table(
      "Search opportunities",
      search.note +
        " " +
        range.startDate +
        " to " +
        range.endDate +
        ". Ranked by reach, purchase intent, position, click rate and lost clicks.",
      ["Search term", "Page", "Impressions", "Clicks", "Change", "CTR", "Position", "Next step"],
      search.rows.map((r) => [
        esc(r.query),
        link(r.path),
        r.impressions,
        r.clicks,
        delta(r.delta),
        (100 * r.ctr).toFixed(1) + "%",
        r.position.toFixed(1),
        esc(r.action),
      ]),
    ) +
      table(
        "Google index sample",
        search.index.length
          ? "Priority pages and a rotating sample. This checks Google’s indexed version."
          : "No index checks in this report.",
        ["Page", "Verdict", "Coverage"],
        search.index.map((i) => [link(i.path), esc(i.verdict), esc(i.coverage)]),
      ) +
      table(
        "Editorial themes",
        "Matching phrases guide the topic choice. The generator receives public themes only.",
        ["Idea", "Topic", "Keyword"],
        data.topics.map((i) => [esc(i.topic), esc(i.category), esc(i.primaryKeyword)]),
      ),
  );
  section.push(
    table(
      "Review queue",
      audit.note +
        " The repository checks below flag possible problems. An older article may still be accurate.",
      ["Page", "Priority", "Check", "Action"],
      issues.map((i) => [link(i.path), badge(i.severity), esc(i.code.replaceAll("-", " ")), esc(i.message)]),
    ) +
      table(
        "Scanned pages",
        "Link counts cover pages read during this crawl.",
        ["Page", "Title", "Links in", "Links out"],
        audit.pages.map((p) => [link(p.path), esc(p.title), p.inbound, p.outbound]),
      ),
  );
  const draftView =
    draft.status === "ok"
      ? '<h3 class="minor">' +
        esc(draft.title) +
        "</h3><pre>" +
        esc(draft.body) +
        "</pre>" +
        download("article.patch", draft.patch, "Download review patch")
      : "";
  const changesView = changes
    .map(
      (c) =>
        "<details><summary>" +
        esc(c.path) +
        "</summary><p>" +
        esc(c.reason) +
        "</p><p><b>" +
        esc(c.title) +
        "</b></p><p>" +
        esc(c.description) +
        "</p></details>",
    )
    .join("");
  section.push(
    card("Article draft", draft.note, draftView) +
      card(
        "Search previews",
        changes.length
          ? "Review the proposals. Remove unwanted entries from the downloaded file before submitting it for approval. Prior approvals are included."
          : "No new metadata changes proposed.",
        changesView +
          (changes.length
            ? download(
                "seo-approved.json",
                JSON.stringify(optimisation.reviewFile, null, 2) + "\n",
                "Export proposals",
              )
            : ""),
      ) +
      table(
        "Content library",
        local.cleaned +
          " legacy editorial labels are hidden by the updated site. Search by town, title or topic.",
        ["Page", "Topic", "Last recorded date"],
        local.pages.map((p) => [link(p.path, p.title), esc(p.category), esc(p.date)]),
      ),
  );
  section.push(
    '<div class="grid">' +
      card(
        "Local update for review",
        "Suggested Business Profile post. Nothing has been sent.",
        "<pre>" + esc(data.profileCopy) + "</pre>",
      ) +
      card(
        "Google reviews",
        profile.note,
        profile.status === "ok"
          ? row("Public reviews", profile.count, badge(profile.stars ? profile.stars + " / 5" : "No ratings"))
          : "",
      ) +
      "</div>" +
      table(
        "Who appears in search",
        market.note,
        ["Query", "Domain", "Position"],
        market.results.map((r) => [esc(r.phrase), link(r.url, r.domain), r.rank]),
      ) +
      card(
        "Potential resource partners",
        "Check each site for relevance before sending an introduction.",
        market.prospects
          .map(
            (p) =>
              "<details><summary>" +
              esc(p.domain) +
              "</summary>" +
              link(p.url, "Visit the resource page") +
              "<pre>" +
              esc(p.draft) +
              "</pre></details>",
          )
          .join(""),
      ) +
      card(
        "AI citations",
        ai.note,
        '<p class="minor">' +
          esc(ai.prompt) +
          "</p>" +
          ai.links.map((l) => '<div class="blocklink">' + link(l.url, l.domain) + "</div>").join(""),
      ),
  );
  const canSee = outcomes.status === "ok";
  section.push(
    metrics([
      [
        "Bookings without attribution",
        ["ok", "partial"].includes(bookings.status) ? bookings.unassigned : null,
      ],
      ["Qualified leads", canSee ? outcomes.qualified : null],
      ["New clients", canSee ? outcomes.clients : null],
      ["New monthly fees", canSee ? gbp(outcomes.mrr) : null],
    ]) +
      table(
        "Discovery calls",
        bookings.note + " Bookings do not confirm attendance.",
        ["Landing page", "Channel", "Bookings"],
        bookings.rows.map((r) => [link(r.path), esc(r.channel), r.bookings]),
      ) +
      (reviews
        ? table(
            "Search traffic and bookings",
            range.startDate + " to " + range.endDate +
              " (Pacific time). " +
              (reviews.length ? "Showing pages with" : "No pages with") +
              " at least 20 Google clicks and at most one booking attributed to organic search. " +
              "Consent choices and missing tags can hide bookings. Check tracking and try the booking link before changing the page.",
            ["Landing page", "Google clicks", "Tracked organic bookings"],
            reviews.map((r) => [link(r.path), r.clicks, r.calls]),
          )
        : "") +
      table(
        "Organic client outcomes",
        outcomes.note,
        ["Landing page", "Qualified", "New clients", "Monthly fees"],
        outcomes.rows.map((r) => [link(r.path), r.qualified, r.clients, gbp(r.mrr)]),
      ),
  );
  section.push(
    card(
      "Connections",
      offline
        ? "Offline preview. Traffic, account data and paid services are disconnected."
        : "This report shows the status at the time of the run.",
      statuses.map(([name, s]) => row(name, s.note, badge(s.status))).join(""),
    ),
  );
  const rendered = section
    .map(
      (part, i) =>
        '<section aria-label="' +
        esc(tabs[i]) +
        '" id="' +
        ids[i] +
        '"' +
        (i ? " hidden" : "") +
        ">" +
        part +
        "</section>",
    )
    .join("");
  const nav = tabs
    .map(
      (tab, i) =>
        '<button type="button" data-view="' +
        ids[i] +
        '" aria-controls="' +
        ids[i] +
        '" aria-pressed="' +
        !i +
        '">' +
        esc(tab) +
        "</button>",
    )
    .join("");
  return (
    '<!DOCTYPE html><html lang="en-GB"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><meta name="referrer" content="no-referrer"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'; img-src data:; base-uri \'none\'; form-action \'none\'"><title>Figures · Search &amp; leads</title><style>' +
    css +
    '</style></head><body><header><div class="wrap"><div class="logo"><b>figures</b><span>Search &amp; leads</span></div><span class="mode">' +
    (offline ? "Offline preview" : "Private report") +
    '</span></div></header><main><div class="title"><h1>Search performance</h1><time>' +
    date.toLocaleDateString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Europe/London",
    }) +
    '</time></div><nav aria-label="Report views">' +
    nav +
    "</nav>" +
    rendered +
    "<footer>Figures &amp; Finance Limited · A dash means data is unavailable. No changes are published from this report.</footer></main><script>(" +
    controls.toString() +
    ")()</script></body></html>"
  );
}
