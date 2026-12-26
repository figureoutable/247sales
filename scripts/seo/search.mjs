// Pull only the two comparison windows we need. Dates use Search Console's Pacific timezone.
import { setTimeout as wait } from "node:timers/promises";

const origin = "https://tryfigures.com";
const pacific = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});
export function searchDay(now) {
  const parts = pacific.formatToParts(now);
  const { year, month, day } = Object.fromEntries(parts.map((p) => [p.type, p.value]));
  return [year, month, day].join("-");
}
export function windows(now) {
  const [year, month, day] = searchDay(now).split("-");
  const ago = (n) => new Date(Date.UTC(+year, +month - 1, +day - n)).toISOString().slice(0, 10);
  return [
    { startDate: ago(30), endDate: ago(3) },
    { startDate: ago(58), endDate: ago(31) },
  ];
}

export async function request(fetchImpl, url, init) {
  for (let i = 0; i < 2; i++) {
    const res = await fetchImpl(url, { ...init, redirect: "error", signal: AbortSignal.timeout(20000) });
    if (res.ok) return res.json();
    if (i === 0 && (!init.method || init.method === "GET") && [502, 503, 504].includes(res.status)) {
      if (fetchImpl === fetch) await wait(1250);
      continue;
    }
    throw new Error("HTTP " + res.status);
  }
}

export function publicPath(url) {
  try {
    if (
      typeof url !== "string" ||
      (!url.startsWith("/") && !url.startsWith(origin + "/")) ||
      url.startsWith("//")
    )
      return null;
    const u = new URL(url, origin);
    if (
      u.username ||
      u.password ||
      /^\/(admin|api|login|studio|logout|private|orders|account)(\/|$)/i.test(u.pathname) ||
      /\d{7}/.test(u.pathname)
    )
      return null;
    if (
      u.origin !== origin ||
      u.search ||
      u.hash ||
      !/^\/[a-z0-9/-]{0,180}$/.test(u.pathname) ||
      u.pathname.includes("//")
    )
      return null;
    return u.pathname.replace(/\/$/, "") || "/";
  } catch {
    return null;
  }
}

// Only retain common queries. Never feed raw Search Console phrases to an external model.
function clean(rows) {
  return rows.flatMap(({ keys, clicks, impressions, position, ctr }) => {
    const [query, url] = keys ?? [],
      path = publicPath(url);
    if (
      !url ||
      !path ||
      !query ||
      ![clicks, impressions, position, ctr].every(Number.isFinite) ||
      impressions < 10 ||
      !/^[\p{L}\p{N} &’'\-?£.]{3,100}$/u.test(query) ||
      /\d{6}|(?:\d\D*){10}/.test(query)
    )
      return [];
    return [{ query, path, clicks, impressions, position, ctr }];
  });
}

export function compare(current, previous) {
  const key = (r) => r.query + "\n" + r.path;
  const prior = new Map(clean(previous).map((r) => [key(r), r]));
  const ranked = clean(current).map((r) => {
    const old = prior.get(key(r));
    const commercial =
      /accountant|bookkeep|payroll|fractional cfo|VAT service|tax adviser|accountancy|near me/i.test(r.query);
    const local = r.path.startsWith("/locations/");
    const lost = old ? Math.max(0, old.clicks - r.clicks) : 0;
    const striking = r.position >= 4 && r.position <= 20;
    const weak = r.position <= 10 && r.ctr < 0.02;
    const score =
      Math.log2(r.impressions + 1) *
        (commercial ? 1.8 : 1) *
        (local ? 1.15 : 1) *
        (striking ? 1.5 : 1) *
        (weak ? 1.3 : 1) +
      Math.min(15, lost);
    return {
      ...r,
      local,
      commercial,
      score: Math.round(score * 10) / 10,
      delta: old ? r.clicks - old.clicks : null,
      action:
        lost >= 3
          ? "Refresh the page and check for lost links"
          : weak
            ? "Test a clearer title and description"
            : striking
              ? "Improve the answer and link from related pages"
              : "Review how the page leads to a call",
    };
  });
  return ranked.sort((a, b) => b.score - a.score || b.impressions - a.impressions).slice(0, 80);
}

async function googleToken(env, fetchImpl) {
  const data = await request(fetchImpl, "https://oauth2.googleapis.com/token", {
    method: "POST",
    body: new URLSearchParams({
      grant_type: "refresh_token",
      client_id: env.GOOGLE_CLIENT_ID,
      client_secret: env.GOOGLE_CLIENT_SECRET,
      refresh_token: env.GOOGLE_REFRESH_TOKEN,
    }),
  });
  if (!data.access_token) throw Error("No access token");
  return { Authorization: "Bearer " + data.access_token, "Content-Type": "application/json" };
}

export async function collectGoogle({
  env = process.env,
  fetchImpl = fetch,
  now = new Date(),
  paths = [],
} = {}) {
  const ranges = windows(now);
  const search = { status: "disabled", note: "Connect Google Search Console.", rows: [], index: [], ranges };
  const profile = {
    status: "disabled",
    note: "Optional Google Business Profile connection.",
    stars: null,
    count: null,
  };
  const auth = [env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET, env.GOOGLE_REFRESH_TOKEN];
  if (!auth.some(Boolean) && !env.GBP_LOCATION && !env.GSC_SITE) return { search, profile };
  let headers;
  try {
    if (!auth.every(Boolean)) throw Error();
    headers = await googleToken(env, fetchImpl);
  } catch {
    search.status = "error";
    search.note = "Check the Google OAuth credentials and refresh token.";
    if (env.GBP_LOCATION) Object.assign(profile, { status: "error", note: "Google sign-in failed." });
    return { search, profile };
  }
  const siteUrl = env.GSC_SITE || "sc-domain:tryfigures.com";
  try {
    if (!["sc-domain:tryfigures.com", origin + "/"].includes(siteUrl)) throw Error();
    const url =
      "https://www.googleapis.com/webmasters/v3/sites/" +
      encodeURIComponent(siteUrl) +
      "/searchAnalytics/query";
    const post = (endpoint, body) =>
      request(fetchImpl, endpoint, { method: "POST", headers, body: JSON.stringify(body) });
    const data = await Promise.all(
      ranges.map((range) =>
        post(url, {
          ...range,
          type: "web",
          dataState: "final",
          dimensions: ["query", "page"],
          rowLimit: 10000,
        }),
      ),
    );
    search.rows = compare(data[0].rows || [], data[1].rows || []);
    search.status = "ok";
    search.note =
      "28 days vs the previous 28. Top query and page pairs with 10+ impressions. A dash means no matching prior row.";
    // Page totals must come from page-only data. The query list is filtered and truncated.
    if (env.CAL_API_KEY) {
      try {
        const totals = await post(url, {
          ...ranges[0],
          type: "web",
          dataState: "final",
          dimensions: ["page"],
          rowLimit: 10000,
        });
        const known = new Set(paths);
        const clicks = new Map();
        for (const row of totals.rows ?? []) {
          const path = publicPath(row.keys?.[0]);
          if (!known.has(path) || !Number.isSafeInteger(row.clicks) || row.clicks < 0) continue;
          clicks.set(path, (clicks.get(path) ?? 0) + row.clicks);
        }
        search.pageClicks = Array.from(clicks, ([path, count]) => ({ path, clicks: count }));
      } catch {
        search.status = "partial";
        search.note += " Page click totals were unavailable.";
      }
    }
    const candidates = Array.from(new Set([...search.rows.map((r) => r.path), ...paths])).filter(
      (p) => publicPath(p) === p,
    );
    const offset = (Math.floor(now.getTime() / 86400000) * 3) % Math.max(1, candidates.length);
    const sample = [
      ...new Set([...candidates.slice(0, 2), ...candidates.slice(offset), ...candidates]),
    ].slice(0, 5);
    for (const path of sample) {
      try {
        const v = await post("https://searchconsole.googleapis.com/v1/urlInspection/index:inspect", {
          inspectionUrl: origin + path,
          siteUrl,
          languageCode: "en-GB",
        });
        const row = v.inspectionResult?.indexStatusResult;
        if (!row?.verdict) throw Error();
        search.index.push({ path, verdict: row.verdict, coverage: row.coverageState || "Unknown" });
      } catch {
        search.status = "partial";
        search.note += " Some index checks were unavailable.";
        break;
      }
    }
  } catch {
    search.status = "error";
    search.note = "Search Console request failed. Check site ownership and API access.";
  }
  if (env.GBP_LOCATION) {
    try {
      if (!/^accounts\/\d+\/locations\/\d+$/.test(env.GBP_LOCATION)) throw Error();
      const url =
        "https://mybusiness.googleapis.com/v4/" +
        env.GBP_LOCATION +
        "/reviews?pageSize=1&fields=averageRating,totalReviewCount";
      const r = await request(fetchImpl, url, { headers });
      Object.assign(profile, {
        status: "ok",
        stars: r.averageRating ?? null,
        count: r.totalReviewCount ?? 0,
        note: "Public rating and review count. No reviewer information is saved.",
      });
    } catch {
      profile.status = "error";
      profile.note = "Check Business Profile location, API access and Google permissions.";
    }
  }
  return { search, profile };
}
