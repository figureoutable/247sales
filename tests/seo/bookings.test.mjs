import assert from "node:assert/strict";
import test from "node:test";
import { collectBookings } from "../../scripts/seo/bookings.mjs";
import { landingTag, readTag, tagBookingLink } from "../../src/lib/booking-source.mjs";

const now = new Date("2026-12-26T09:00:00Z");
const options = { env: { CAL_API_KEY: "fake-test" }, now, paths: ["/locations/surrey/woking"] };
const lead = {
  uid: "do-not-report",
  eventType: { slug: "discoverycall" },
  createdAt: "2026-12-25T10:00:00Z",
  status: "accepted",
  attendees: [{ name: "PRIVATE", email: "private@example.test" }],
  bookingFieldsResponses: { figures_source: "figures:organic:/locations/surrey/woking" },
};
const page = (data, cursor = null) =>
  Response.json({
    status: "success",
    data,
    pagination: { hasMore: !!cursor, nextCursor: cursor },
  });
const url = "https://cal.com/figures/discoverycall";

test("passes only the public path and a coarse channel, preserving Cal's campaign fields", () => {
  const path = "/locations/surrey/woking";
  const landing = new URL("https://tryfigures.com" + path + "?email=private#secret");
  const source = landingTag(landing, "https://www.google.co.uk/search?q=secret", path);
  assert.equal(source, "figures:organic:" + path);
  assert.equal(landingTag(landing, "", ""), null);
  const tagged = tagBookingLink(url + "?utm_campaign=brand", source);
  assert.doesNotMatch(tagged, /secret|private|google/);
  const fields = new URL(tagged).searchParams;
  assert.equal(fields.get("figures_source"), source);
  assert.equal(fields.get("utm_content"), source);
  assert.equal(fields.get("utm_campaign"), "brand");
  assert.equal(
    new URL(tagBookingLink(url + "?utm_content=keep", source)).searchParams.get("utm_content"),
    "keep",
  );
  assert.equal(tagBookingLink(url, null), url);
  assert.equal(tagBookingLink(url + "/other", source), url + "/other");
  assert.equal(
    tagBookingLink("https://other.test/figures/discoverycall", source),
    "https://other.test/figures/discoverycall",
  );
  assert.equal(readTag(source, new Set()), null);
  for (const bad of [
    "figures:organic:/admin",
    "figures:referral:/about?name=private",
    "figures:other:/",
    {},
  ]) {
    assert.equal(readTag(bad, new Set()), null);
  }
});

test("paid and campaign markers override a search referrer", () => {
  const home = new URL("https://tryfigures.com/");
  assert.equal(landingTag(home, "https://google.com.bad.test", ""), "figures:referral:/");
  assert.equal(landingTag(home, "", ""), "figures:direct:/");
  home.search = "?utm_source=news";
  assert.equal(landingTag(home, "https://www.google.com/", ""), "figures:campaign:/");
  home.search = "?gclid=private";
  assert.equal(landingTag(home, "https://www.google.com/", ""), "figures:paid:/");
});

test("counts distinct accepted discovery events in 28 days, keeping unattributed separate", async () => {
  let calls = 0;
  const fetched = await collectBookings({
    ...options,
    fetchImpl: async (href, init) => {
      const api = new URL(href);
      assert.equal(api.origin + api.pathname, "https://api.cal.com/v2/bookings");
      assert.equal(api.searchParams.get("afterCreatedAt"), "2026-11-28T09:00:00.000Z");
      assert.equal(api.searchParams.get("beforeCreatedAt"), now.toISOString());
      assert.equal(init.headers["cal-api-version"], "2026-05-01");
      assert.equal(init.headers.Authorization, "Bearer fake-test");
      assert.equal(init.redirect, "error");
      calls++;
      if (calls === 1)
        return page(
          [
            lead,
            { ...lead, uid: "old", createdAt: "2026-11-01" },
            { ...lead, uid: "future", createdAt: "2027-01-01" },
            { ...lead, uid: "void", status: "cancelled" },
            { ...lead, uid: "pending", status: "pending" },
            { ...lead, uid: "unrelated", eventType: { slug: "other" } },
            { ...lead, uid: "moved", rescheduledToUid: "future" },
          ],
          "next token",
        );
      assert.equal(api.searchParams.get("cursor"), "next token");
      return page([
        lead,
        {
          ...lead,
          uid: "second",
          bookingFieldsResponses: null,
          metadata: { utm_content: "figures:organic:/locations/surrey/woking" },
        },
        {
          ...lead,
          uid: "anonymous",
          bookingFieldsResponses: { figures_source: "figures:organic:/blog/private" },
        },
      ]);
    },
  });
  assert.equal(calls, 2);
  assert.equal(fetched.status, "ok");
  assert.equal(fetched.total, 3);
  assert.equal(fetched.unassigned, 1);
  assert.deepEqual(fetched.rows, [{ path: "/locations/surrey/woking", channel: "organic", bookings: 2 }]);
  assert.doesNotMatch(JSON.stringify(fetched), /private|do-not-report|fake-test/i);
});

test("offline/failed calls are distinguishable from a verified zero, with no error data leaked", async () => {
  const offline = await collectBookings({ env: {}, fetchImpl: () => assert.fail() });
  assert.equal(offline.status, "disabled");
  const missing = await collectBookings({ ...options, fetchImpl: async () => page([]) });
  assert.equal(missing.status, "ok");
  assert.equal(missing.total, 0);
  const failed = await collectBookings({
    ...options,
    fetchImpl: async () => {
      throw Error("private");
    },
  });
  assert.equal(failed.status, "error");
  assert.doesNotMatch(JSON.stringify(failed), /private/);
  const partial = await collectBookings({ ...options, fetchImpl: async () => page([lead], "loop") });
  assert.equal(partial.status, "partial");
  assert.equal(partial.total, 1);
  const apiFailure = await collectBookings({
    ...options,
    fetchImpl: async () => new Response("private", { status: 401 }),
  });
  assert.equal(apiFailure.status, "error");
  assert.doesNotMatch(JSON.stringify(apiFailure), /private/);
});
