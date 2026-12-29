import assert from "node:assert/strict";
import { test } from "node:test";
import { POST } from "../../src/app/api/tools/report/route.ts";

const canonical = "https://tryfigures.com";
const local = "http://localhost:3000";
const settings = {
  VERCEL_ENV: "production", CRON_SECRET: "x".repeat(48), LEAD_EMAILS_ENABLED: "1",
  KV_REST_API_URL: "https://queue.invalid", KV_REST_API_TOKEN: "mock",
  RESEND_FROM: "Figures <test@example.org>", RESEND_API_KEY: "mock",
};

test("only the public production origin passes the proxy check, even when Next sees an internal URL", async t => {
  const env = process.env;
  t.after(() => { process.env = env; });
  process.env = { ...settings };
  const network = t.mock.method(globalThis, "fetch", async () => { throw Error("Unexpected provider call"); });
  async function status(origin, extra = {}, body = "{}") {
    const response = await POST(new Request(local + "/api/tools/report", {
      method: "POST", body, headers: {
        host: "tryfigures.com", "content-type": "application/json", ...origin && { origin }, ...extra,
      },
    }));
    assert.equal(response.headers.get("cache-control"), "no-store");
    return response.status;
  }
  assert.equal(await status(canonical), 400); // Reaches report validation.
  assert.equal(await status(canonical, { "content-type": "text/plain" }), 415);
  assert.equal(await status(canonical, { "content-length": "4097" }), 413);
  assert.equal(await status(canonical, {}, "x".repeat(4097)), 413);
  for (const origin of [undefined, "null", local, "http://tryfigures.com", canonical + ".example.org"]) {
    assert.equal(await status(origin), 403);
  }
  assert.equal(await status("https://other.example", {
    host: "other.example", "x-forwarded-host": "other.example", "x-forwarded-proto": "https",
  }), 403);
  process.env.VERCEL_ENV = "preview";
  assert.equal(await status(canonical), 503);
  assert.equal(await status(local), 503);
  delete process.env.VERCEL_ENV;
  assert.equal(await status(local), 400);
  assert.equal(await status(canonical), 403);
  assert.equal(network.mock.callCount(), 0);
});
