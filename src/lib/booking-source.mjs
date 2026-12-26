// Shared by Cal links and the private report. Never forward arbitrary URL parameters.
import { publicToolPaths } from "./tool-links.mjs";

const pages = new Set([
  ...publicToolPaths,
  "/",
  "/about",
  "/contact",
  "/services",
  "/blog",
  "/locations",
  "/locations/surrey",
  "/locations/south-west-london",
  "/fractionalcfo",
  "/accountstax",
  "/accountsandtax",
  "/mtdincometax",
  "/checklists",
  "/finance-dashboard",
  "/home-expense-calculator",
  "/tax-deductible-expenses",
]);
const dynamic = /^\/(?:blog|services|locations\/(?:surrey|south-west-london))\/[a-z0-9-]{1,145}$/;
const engines =
  /(^|\.)(google\.co\.uk|google\.com|bing\.com|duckduckgo\.com|search\.yahoo\.com|ecosia\.org|brave\.com)$/;
const channels = new Set(["paid", "organic", "campaign", "referral", "direct", "internal"]);

/** @param {string} path @param {Set<string>} known */
function allowed(path, known) {
  return pages.has(path) || (dynamic.test(path) && known.has(path));
}

/** @param {URL} page @param {string} referrer @param {string} canonical */
export function landingTag(page, referrer, canonical) {
  const path = page.pathname;
  if (!allowed(path, new Set([canonical]))) return null;
  const params = page.searchParams;
  const medium = params.get("utm_medium")?.toLowerCase();
  let channel = "direct";
  if (
    ["gclid", "gbraid", "wbraid", "msclkid"].some((k) => params.has(k)) ||
    /^(cpc|ppc|cpm|paid|paidsearch|paid[_-]social)$/.test(medium || "")
  ) {
    channel = "paid";
  } else if (medium === "organic") {
    channel = "organic";
  } else if (medium || params.has("utm_source") || params.has("utm_campaign")) {
    channel = "campaign";
  } else if (referrer) {
    let host;
    try {
      host = new URL(referrer).hostname;
    } catch {
      return null;
    }
    if (host === page.hostname) channel = "internal";
    else channel = engines.test(host) ? "organic" : "referral";
  }
  return `figures:${channel}:${path}`;
}

/** @param {string} href @param {string|null} tag */
export function tagBookingLink(href, tag) {
  if (!tag) return href;
  const url = new URL(href);
  if (url.origin !== "https://cal.com" || url.pathname !== "/figures/discoverycall") return href;
  // Standard UTMs appear in Cal. A hidden optional text field also makes the tag
  // available in bookingFieldsResponses when the API doesn't expose standard UTMs.
  for (const key of ["utm_content", "figures_source"]) {
    if (!url.searchParams.has(key)) url.searchParams.set(key, tag);
  }
  return url.href;
}

/** @param {unknown} value @param {Set<string>} known */
export function readTag(value, known) {
  if (typeof value !== "string" || value.length > 200) return null;
  const parts = value.split(":");
  const [prefix, channel, path] = parts;
  if (parts.length !== 3 || prefix !== "figures" || !channels.has(channel) || !allowed(path, known))
    return null;
  return { path, channel };
}
