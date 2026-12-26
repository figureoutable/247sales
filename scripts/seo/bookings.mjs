import { readTag } from "../../src/lib/booking-source.mjs";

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
  const known = new Set(paths);
  const ids = new Set();
  const groups = new Map();
  const cursors = new Set();
  let unassigned = 0;
  function result(status, note) {
    const rows = [...groups.values()].sort((a, b) => b.bookings - a.bookings);
    return { status, note, rows, total: ids.size, unassigned };
  }
  if (!env.CAL_API_KEY) return result("disabled", "Set CAL_API_KEY for confirmed discovery calls.");
  const url = new URL("https://api.cal.com/v2/bookings");
  url.searchParams.set("afterCreatedAt", new Date(start).toISOString());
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
          !(created > start && created < end) ||
          !b.uid ||
          ids.has(b.uid)
        )
          continue;
        ids.add(b.uid);
        const fields = b.bookingFieldsResponses;
        const tag = [fields?.figures_source, fields?.utm_content, b.metadata?.utm_content, b.utm_content]
          .map((v) => readTag(v, known))
          .find(Boolean);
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
