// All network calls can be replaced in offline tests. Never forward API payloads to public CI logs.
export class EditorialError extends Error {}
export const DEFAULT_MODEL = "gpt-6.1-terra";

export async function openaiJson(
  messages,
  {
    apiKey = process.env.OPENAI_API_KEY,
    model = process.env.SEO_MODEL?.trim() || DEFAULT_MODEL,
    maxCompletionTokens = 4096,
    fetchImpl = fetch,
  } = {},
) {
  if (!apiKey) throw new EditorialError("Missing OPENAI_API_KEY. Configure it as an Actions secret.");
  const res = await fetchImpl("https://api.openai.com/v1/chat/completions", {
    method: "POST",
    signal: AbortSignal.timeout(120_000),
    redirect: "error",
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${apiKey}` },
    body: JSON.stringify({
      model,
      messages,
      max_completion_tokens: maxCompletionTokens,
      response_format: { type: "json_object" },
      store: false,
    }),
  });
  if (!res.ok) {
    const action =
      res.status === 404
        ? "Check model access and set SEO_MODEL to a supported Chat Completions model."
        : [401, 403].includes(res.status)
          ? "Check the OPENAI_API_KEY secret and project access."
          : res.status === 429
            ? "Check quota and rate limits before retrying."
            : "Check model compatibility and API status.";
    throw new EditorialError(`OpenAI returned HTTP ${res.status}. ${action}`);
  }
  try {
    const { choices } = await res.json();
    const result = choices?.[0];
    if (result?.finish_reason !== "stop" || result.message?.refusal) throw new EditorialError();
    const data = JSON.parse(result.message.content);
    if (data && typeof data === "object" && !Array.isArray(data)) return data;
  } catch {
    /* Do not expose the model's response. */
  }
  throw new EditorialError("Expected a complete JSON object from the editorial model. No article accepted.");
}

export const categories = [
  "Tax",
  "Compliance",
  "VAT",
  "Payroll",
  "Bookkeeping",
  "Cash Flow",
  "Reporting",
  "FP&A",
  "Systems",
  "Leadership",
];
export const services = [
  "statutory-accounts-tax",
  "payroll-paye",
  "bookkeeping-xero",
  "fractional-cfo",
  "management-reporting",
  "vat",
  "cash-flow-management",
  "budgeting-forecasting",
  "board-investor-reporting",
];
const internal = new Set(["/contact", "/#book", ...services.map((id) => "/services/" + id)]);
const key = (s) =>
  s
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]/gu, " ")
    .trim()
    .replace(/\s+/g, " ");

function safePhrase(value) {
  return (
    typeof value === "string" &&
    value.trim().length >= 2 &&
    value.length <= 180 &&
    /^[\p{L}\p{N} £%&'’()+.,/?:–-]+$/u.test(value) &&
    !/(?:\d[ ().+-]*){8}|https?:|www\.|\.com\b|\.co\.uk\b|ignore (?:all |previous )?instructions/i.test(value)
  );
}

// Only ever pass selected topic fields to the writer. No metrics, account fields or raw API rows.
export function filterTopics(candidates, used, titles) {
  if (!Array.isArray(candidates)) return [];
  const seen = new Set([...titles, ...used.flatMap((t) => [t.topic, t.primaryKeyword])].map(key));
  const approved = [];
  for (const entry of candidates.slice(0, 100)) {
    if (!entry || !categories.includes(entry.category)) continue;
    const { topic, primaryKeyword, secondaryKeywords = [], category } = entry;
    if (
      !safePhrase(topic) ||
      !safePhrase(primaryKeyword) ||
      !Array.isArray(secondaryKeywords) ||
      !secondaryKeywords.every(safePhrase)
    )
      continue;
    if (seen.has(key(topic)) || seen.has(key(primaryKeyword))) continue;
    approved.push({
      topic: topic.trim(),
      primaryKeyword: primaryKeyword.trim(),
      secondaryKeywords: secondaryKeywords.slice(0, 3),
      category,
      used: false,
    });
    seen.add(key(topic));
    seen.add(key(primaryKeyword));
  }
  return approved;
}

const gov = "https://www.gov.uk";
const cleanText = (s) =>
  s
    .replace(/<(script|style|nav)\b[^>]*>[\s\S]*?<\/\1>/gi, " ")
    .replace(/<[^>]*>/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export async function fetchGovUkSources(query, fetchImpl = fetch) {
  const get = (url) => fetchImpl(url, { signal: AbortSignal.timeout(12_000), redirect: "error" });
  try {
    const search = await get(gov + "/api/search.json?count=5&q=" + encodeURIComponent(query));
    if (!search.ok) return [];
    const { results } = await search.json();
    const links = new Map();
    for (const result of results.slice(0, 5)) {
      if (typeof result?.title !== "string" || typeof result.link !== "string") continue;
      const link = result.link.startsWith("/") ? gov + result.link : result.link;
      if (/^https:\/\/www\.gov\.uk\/[a-z0-9][a-z0-9/-]*$/i.test(link)) {
        links.set(link, cleanText(result.title).slice(0, 200));
      }
    }
    // Fetch the actual GOV.UK guidance. Search summaries alone aren't an adequate source.
    const pages = await Promise.allSettled(
      [...links].map(async ([link, title]) => {
        const page = await get(link);
        if (!page.ok || !page.headers.get("content-type")?.includes("text/html")) return;
        const main = (await page.text()).match(/<main\b[^>]*>([\s\S]*?)<\/main>/i)?.[1];
        const description = cleanText(main || "").slice(0, 3600);
        if (description.length >= 160) return { title, link, description };
      }),
    );
    return pages.flatMap((p) => (p.status === "fulfilled" && p.value ? [p.value] : []));
  } catch {
    return [];
  }
}

const regulated =
  /\b(tax(es|ation|able)?|vat|hmrc|paye|national insurance|companies house|mtd|filing deadline|self assessment|statutory pay)\b/i;
export function requireEvidence(topic, sources, article = "") {
  if (
    !sources.length &&
    (["Tax", "Compliance", "VAT", "Payroll"].includes(topic.category) ||
      regulated.test([topic.topic, topic.primaryKeyword, ...topic.secondaryKeywords, article].join(" ")))
  ) {
    throw new EditorialError("No usable GOV.UK citation for regulated content. Review sources before retrying.");
  }
}

export function stripOpeningLabel(body) {
  if (typeof body !== "string") return body;
  return body
    .trim()
    .replace(
      /^(?:#{1,3}[ \t]+)?(?:\*\*)?Opening paragraphs?(?: introducing the topic)?[.:]?(?:\*\*)?[ \t]*\r?\n+/i,
      "",
    )
    .trim();
}

export function validatePost(post, topic, sources, previous, { publish = false } = {}) {
  const { title, slug, excerpt, body, heroImagePrompt } = post;
  const plain = (s, max) =>
    typeof s === "string" &&
    s.trim().length > 0 &&
    s.length <= max &&
    !/[<>\p{C}]/u.test(s) &&
    !/\$\{|https?:|www\.|@/i.test(s);
  if (
    !plain(title, 75) ||
    !plain(excerpt, 180) ||
    !plain(heroImagePrompt, 1200) ||
    typeof slug !== "string" ||
    slug.length > 100 ||
    !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(slug)
  ) {
    throw new EditorialError("Draft contains missing or unsafe article metadata.");
  }
  const slugs = [...previous.matchAll(/current:\s*"([^"]+)"/g)].map((m) => m[1]);
  const titles = [...previous.matchAll(/title:\s*"([^"]+)"/g)].map((m) => key(m[1]));
  if (slugs.includes(slug) || titles.includes(key(title)))
    throw new EditorialError("Duplicate article slug or title.");
  if (
    typeof body !== "string" ||
    body.length > 60_000 ||
    body.trim().split(/\s+/).length < 350 ||
    !/^## /m.test(body) ||
    /^\s*#\s/m.test(body) ||
    /[<>`\\]|\$\{|!\[|\p{Cf}/u.test(body)
  ) {
    throw new EditorialError("Draft is incomplete or contains unsupported HTML, code or images.");
  }
  // Only inline Markdown links to actual service pages or guidance fetched for this draft.
  const used = new Set();
  const trusted = new Set(sources.map((s) => s.link));
  const text = body.replace(/\[([^\[\]\n]+)\]\(([^\s()]+)\)/g, (_, label, url) => {
    if (!trusted.has(url) && !internal.has(url)) throw new EditorialError("Draft includes an unverified link.");
    used.add(url);
    return label;
  });
  if (/\[|\]|(?:https?|ftp|javascript|data|mailto):|www\.|@|&#/i.test(text)) {
    throw new EditorialError("Draft has a raw URL, reference link or unsupported markup.");
  }
  if (![...used].some((s) => s.startsWith("/services/")))
    throw new EditorialError("Draft needs a relevant service link.");
  const cited = sources.filter((s) => used.has(s.link));
  requireEvidence(topic, cited, [title, excerpt, text].join(" "));
  if (publish) {
    if (!cited.length) throw new EditorialError("No verified GOV.UK link in the article.");
    if (!used.has("/#book")) throw new EditorialError("Missing booking link.");
    if (/opening paragraphs?|heroImagePrompt|existing blog post titles|return only a valid json|primary keyword:|secondary keywords:|hero image prompt|several h2 sections/i.test([title, excerpt, text].join(" ")))
      throw new EditorialError("Article contains a drafting instruction.");
    checkFigures(title, excerpt, body, cited);
  }
}

// This is a mechanical source check, not an assessment of whether a rule applies
// to a reader. Keep numbers with their units, dates or fiscal years. A matching
// digit elsewhere on a page does not substantiate a rate, amount or deadline.
const figures = (text) =>
  text.toLowerCase()
    .replace(/\*\*|__/g, "")
    .replace(/&(?:nbsp|#160);/g, " ")
    .replace(/&(?:pound|#163);/g, "£")
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .replace(/(\d)\s*(?:per cent\b|percent\b|%)/g, "$1%")
    .replace(/£\s+/g, "£")
    .replace(/\s+/g, " ")
    .match(/\b\d{1,2} (?:january|february|march|april|may|june|july|august|september|october|november|december)(?: \d{4})?\b|\b\d{4}(?:\/\d{2}| to \d{4})\b|£?\d+(?:\.\d+)?(?:%| (?:million|billion|pounds?|days?|weeks?|months?|years?|hours?)\b|[km]\b)?/g) || [];

function checkFigures(title, excerpt, body, cited) {
  const sources = new Map(cited.map(s => [s.link, figures(s.description || "")]));
  const blocks = [title, excerpt, ...body.split(/\n\s*\n|\n(?=\s*(?:[-*]|\d+\.) )/)];
  for (const block of blocks) {
    const allowed = new Set();
    const prose = block.replace(/^\s*\d+\. /, "").replace(/\[([^\[\]\n]+)\]\(([^\s()]+)\)/g, (_, label, url) => {
      for (const value of sources.get(url) || []) allowed.add(value);
      return label;
    });
    if (/\b[a-z]+[- ](?:per cent|percent|pounds?)\b/i.test(prose) ||
        figures(prose).some(value => !allowed.has(value))) {
      throw new EditorialError("A figure is missing from the GOV.UK guidance cited with it. Topic remains pending.");
    }
  }
}
