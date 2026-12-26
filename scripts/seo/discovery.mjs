import { setTimeout as sleep } from "node:timers/promises";
import { request } from "./search.mjs";

// Public campaign terms only. Personal data and analytics terms never enter the prompts.
const themes = [
  [
    /payroll|paye/i,
    "Payroll",
    "payroll services UK",
    "When should a small employer outsource payroll?",
    "payroll costs",
    "payroll checklist",
  ],
  [
    /cash flow|cashflow|forecast/i,
    "Cash Flow",
    "cash flow forecast UK",
    "How to plan for a late customer payment before payroll",
    "cash flow planning",
    "late invoice",
  ],
  [
    /bookkeep|xero/i,
    "Bookkeeping",
    "small business bookkeeping UK",
    "Which bookkeeping tasks should a founder hand over first?",
    "outsourced bookkeeping",
    "month end checklist",
  ],
  [
    /\bvat\b/i,
    "VAT",
    "VAT accountant UK",
    "What to take to your first VAT review with an accountant",
    "VAT records",
    "VAT review checklist",
  ],
  [
    /accountant|accounting|switch/i,
    "Compliance",
    "switching accountants UK",
    "How to check who handles each filing when switching accountants",
    "accountant handover",
    "filing checklist",
  ],
  [
    /director|expense|tax/i,
    "Tax",
    "business expenses UK",
    "What records should you bring to a year-end expenses review?",
    "expense records",
    "company tax review",
  ],
  [
    /management accounts|cfo|board/i,
    "Reporting",
    "management accounts UK",
    "Which numbers should you check before your next hire?",
    "management reporting",
    "hiring costs",
  ],
];
export function editorialTopics(rows) {
  const result = new Map();
  for (const { query, position, impressions } of rows) {
    if (position < 4 || impressions < 20) continue;
    const match = themes.find(([test]) => test.test(query));
    if (!match) continue;
    const [, category, primaryKeyword, topic, ...secondaryKeywords] = match;
    result.set(topic, {
      category,
      primaryKeyword,
      topic,
      secondaryKeywords: [...secondaryKeywords, primaryKeyword],
    });
  }
  return [...result.values()];
}

const markets = ["Woking", "Guildford", "Surrey", "South West London"];
export function market(now) {
  return markets[Math.floor(now.getTime() / 604800000) % markets.length];
}
function safeResult(raw) {
  try {
    const u = new URL(raw);
    if (
      u.protocol !== "https:" ||
      u.username ||
      u.password ||
      u.port ||
      u.pathname.length > 240 ||
      !/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(u.hostname)
    )
      return null;
    return { domain: u.hostname.replace(/^www\./, ""), url: u.origin + u.pathname };
  } catch {
    return null;
  }
}

export async function landscape({ env = process.env, now = new Date(), fetchImpl = fetch } = {}) {
  const region = market(now);
  const result = {
    status: "disabled",
    note: "Optional Brave Search sampling is off.",
    region,
    results: [],
    prospects: [],
  };
  if (env.SEO_SAMPLE_SEARCH !== "1") return result;
  if (!env.BRAVE_SEARCH_KEY)
    return { ...result, status: "error", note: "Add a Brave Search key or turn off sampling." };
  const phrases = [
    "small business accountant " + region,
    "bookkeeping services " + region,
    region + " local business support resources for small businesses",
  ];
  for (const [i, phrase] of phrases.entries()) {
    const url = new URL("https://api.search.brave.com/res/v1/web/search");
    url.search = new URLSearchParams({
      q: phrase,
      count: "10",
      country: "GB",
      search_lang: "en",
      text_decorations: "false",
    }).toString();
    try {
      if (i > 0 && fetchImpl === fetch) await sleep(1150);
      const response = await request(fetchImpl, url.href, {
        headers: { "X-Subscription-Token": env.BRAVE_SEARCH_KEY, Accept: "application/json" },
      });
      const unique = new Set();
      for (const [index, item] of (response.web?.results || []).slice(0, 10).entries()) {
        const candidate = safeResult(item.url);
        if (!candidate || unique.has(candidate.domain)) continue;
        unique.add(candidate.domain);
        if (i !== 2) {
          result.results.push({ ...candidate, phrase, rank: index + 1 });
        } else if (
          !/(^|\.)tryfigures\.com$/.test(candidate.domain) &&
          /business|resources|support|chamber|enterprise/i.test(item.title + " " + candidate.url)
        ) {
          result.prospects.push({
            ...candidate,
            draft:
              "Hello, I came across your business resources for " +
              region +
              ". We built a free home expense calculator for UK business owners. Would it be useful to your readers? You can try it at https://tryfigures.com/home-expense-calculator. Best wishes, Josh Lee, Figures.",
          });
        }
      }
      result.status = "ok";
    } catch {
      result.status = i ? "partial" : "error";
      result.note = "Could not complete the sample. Check the Brave plan, credentials and quota.";
      return result;
    }
  }
  result.note =
    "UK Brave results for " +
    region +
    ". First result per domain. Check suggested partners manually before contacting them.";
  return result;
}

export async function citations({ env = process.env, now = new Date(), fetchImpl = fetch } = {}) {
  const region = market(now);
  const prompt =
    "Which accountancy firms serve small businesses in " +
    region +
    ", UK? Use web search to provide three options. Cite the firms’ own websites.";
  const sample = { status: "disabled", note: "Optional AI citation sampling is off.", prompt, links: [] };
  if (env.SEO_SAMPLE_AI !== "1") return sample;
  if (!env.OPENAI_API_KEY)
    return { ...sample, status: "error", note: "Add an API key or disable AI sampling." };
  try {
    const res = await request(fetchImpl, "https://api.openai.com/v1/responses", {
      method: "POST",
      headers: { Authorization: "Bearer " + env.OPENAI_API_KEY, "Content-Type": "application/json" },
      body: JSON.stringify({
        model: env.SEO_SEARCH_MODEL || "gpt-6.1-terra",
        store: false,
        input: prompt,
        tools: [{ type: "web_search" }],
        tool_choice: "required",
        max_tool_calls: 1,
        max_output_tokens: 2200,
      }),
    });
    if (
      res.status !== "completed" ||
      !res.output.some((x) => x.type === "web_search_call" && x.status === "completed")
    )
      throw Error();
    for (const item of res.output.filter((x) => x.type === "message")) {
      for (const block of item.content || []) {
        for (const ref of block.annotations || []) {
          const link = ref.type === "url_citation" && safeResult(ref.url);
          if (link && !sample.links.some((entry) => entry.url === link.url)) sample.links.push(link);
        }
      }
    }
    if (!sample.links.length)
      return {
        ...sample,
        status: "partial",
        note: "The answer had no usable citations. No visibility score was assigned.",
      };
    const cited = sample.links.some((l) => /(^|\.)tryfigures\.com$/.test(l.domain));
    return {
      ...sample,
      status: "ok",
      cited,
      note:
        (cited ? "Figures was cited." : "Figures was not cited.") +
        " One OpenAI web answer sampled for " +
        region +
        ".",
    };
  } catch {
    return {
      ...sample,
      status: "error",
      note: "AI sampling failed. Check model access, web search support and budget.",
    };
  }
}

export function localDraft(now) {
  const region = market(now);
  return (
    "Running a business in " +
    region +
    "? If a customer paid a month late, could you still cover payroll? Bring your next big payment date to a free call with Josh. We’ll talk through how a cash flow forecast could help. https://tryfigures.com/services/cash-flow-management"
  );
}
