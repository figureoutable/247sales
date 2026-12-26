import { readTag } from "../../src/lib/booking-source.mjs";
import { searchDay, windows } from "./search.mjs";

// https://cal.com/docs/api-reference/v2/bookings/get-all-bookings
// Read booked calls by creation date. No attendee, host or free-text fields are returned.
export async function collectBookings({
  env = process.env,
  fetchImpl = fetch,
  now = new Date(),
  paths = [],
} = {}) {
  const end = now.getTime();
  const start = end - 28 * 86_400_000;
  // Search Console lags a few days. Cover both periods in one Cal request,
  // then match the search comparison by calendar day in Pacific time.
  const range = env.GOOGLE_CLIENT_ID && env.GOOGLE_CLIENT_SECRET && env.GOOGLE_REFRESH_TOKEN
    ? windows(now)[0]
    : null;
  const from = range ? Date.parse(range.startDate) : start;
  const organic = new Map();
  const known = new Set(paths);
  const ids = new Set();
  const groups = new Map();
  const cursors = new Set();
  let total = 0;
  let unassigned = 0;
  function result(status, note) {
    const rows = [...groups.values()].sort((a, b) => b.bookings - a.bookings);
    const searchPeriod = range && {
      ...range,
      calls: Array.from(organic, ([path, count]) => ({ path, count })),
    };
    return { status, note, rows, total, unassigned, searchPeriod };
  }
  if (!env.CAL_API_KEY) return result("disabled", "Set CAL_API_KEY for confirmed discovery calls.");
  const url = new URL("https://api.cal.com/v2/bookings");
  url.searchParams.set("afterCreatedAt", new Date(from).toISOString());
  url.searchParams.set("beforeCreatedAt", new Date(end).toISOString());
  url.searchParams.set("limit", "100");
  let problem = "Cal.com could not be reached.";
  try {
    for (let page = 0; page < 20; page++) {
      const response = await fetchImpl(url.href, {
        headers: { "cal-api-version": "2026-05-01", Authorization: "Bearer " + env.CAL_API_KEY },
        signal: AbortSignal.timeout(12_000),
        redirect: "error",
      });
      if (!response.ok) {
        problem = "Cal.com returned HTTP " + response.status + ". Check bookings read access.";
        break;
      }
      const { status, data, pagination } = await response.json();
      if (status !== "success" || !Array.isArray(data)) {
        problem = "Unexpected Cal.com response. Check the API version.";
        break;
      }
      for (const b of data) {
        const created = Date.parse(b.createdAt);
        if (
          b.eventType?.slug !== "discoverycall" ||
          b.status !== "accepted" ||
          b.rescheduledToUid ||
          !(created > from && created < end) ||
          !b.uid ||
          ids.has(b.uid)
        )
          continue;
        ids.add(b.uid);
        const fields = b.bookingFieldsResponses;
        const tag = [fields?.figures_source, fields?.utm_content, b.metadata?.utm_content, b.utm_content]
          .map((v) => readTag(v, known))
          .find(Boolean);
        if (range && tag?.channel === "organic") {
          const day = searchDay(created);
          if (day >= range.startDate && day <= range.endDate)
            organic.set(tag.path, (organic.get(tag.path) || 0) + 1);
        }
        if (created <= start) continue;
        total++;
        if (!tag) {
          unassigned++;
          continue;
        }
        const key = tag.channel + ":" + tag.path;
        const row = groups.get(key) ?? { ...tag, bookings: 0 };
        row.bookings++;
        groups.set(key, row);
      }
      if (pagination?.hasMore === false) {
        return result(
          "ok",
          `Confirmed discovery calls created in the last 28 days. ${unassigned} without a recognised source. Attendance and lead quality are separate.`,
        );
      }
      const cursor = pagination?.nextCursor;
      if (pagination?.hasMore !== true || typeof cursor !== "string" || !cursor || cursors.has(cursor)) {
        return result("partial", "Cal.com pagination was incomplete. Counts are a lower bound.");
      }
      cursors.add(cursor);
      url.searchParams.set("cursor", cursor);
      if (page === 19) return result("partial", "Reached the 2,000 record limit. Counts are a lower bound.");
    }
  } catch {
    // Provider/network error messages may contain private data. Never log them.
  }
  return result(cursors.size ? "partial" : "error", problem);
}

// Aggregate signals only. Clicks and bookings are independent, never a matched cohort.
export function pagesToReview(search, bookings) {
  const period = bookings.searchPeriod;
  if (
    search.status !== "ok" ||
    bookings.status !== "ok" ||
    !Array.isArray(search.pageClicks) ||
    !period ||
    period.startDate !== search.ranges[0].startDate ||
    period.endDate !== search.ranges[0].endDate
  ) return null;
  const calls = new Map(period.calls.map(({ path, count }) => [path, count]));
  return search.pageClicks
    .filter(({ clicks }) => clicks >= 20)
    .map(({ path, clicks }) => ({ path, clicks, calls: calls.get(path) ?? 0 }))
    .filter(({ calls }) => calls <= 1)
    .sort((a, b) => b.clicks - a.clicks);
}
