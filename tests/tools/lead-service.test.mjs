import assert from "node:assert/strict";
import test from "node:test";
import { authorised, leadConfig, leadService, parseReport, RequestError } from "../../src/lib/lead-service.ts";
import { optInText } from "../../src/lib/tool-inputs.ts";
import { CONTACT_EMAIL } from "../../src/lib/constants.ts";

const hour = 3600_000;
const day = 24 * hour;
const ip = "192.0.2.50";
const email = "owner+demo@example.org";
const env = {
  VERCEL_ENV: "production",
  LEAD_EMAILS_ENABLED: "1",
  RESEND_API_KEY: "mock-resend",
  RESEND_FROM: "Figures <reports@example.org>",
  CRON_SECRET: "test-only-".repeat(4),
  UPSTASH_REDIS_REST_URL: "https://queue.invalid/",
  UPSTASH_REDIS_REST_TOKEN: "mock-queue",
};
const config = leadConfig(env);
const example = {
  slug: "cash-flow", email: " Owner+Demo@Example.Org ", optedIn: true, website: "",
  requestId: "12345678-0123-4000-8000-abcdef123456",
  answers: { opening: 4567.89, receipts: 3000, payments: 2000, extra: 6500, when: 1 },
};

function invitation(report) {
  const url = new URL(report.text.split("\n").find(line => line.includes("?action=confirm")));
  assert.equal(url.origin, "https://tryfigures.com");
  const id = url.searchParams.get("id");
  assert.match(id, /^[a-f0-9]{64}\.[a-f0-9]{64}$/);
  return id;
}

// Fetch is injected for the entire service. No shared network or wall clock.
function harness(options = {}) {
  let time = Date.UTC(2026, 10, 1);
  const store = new Map(), expiries = new Map(), jobs = new Map(), accepted = new Map();
  const attempts = [], outbox = [], transactions = [];
  const failures = [];
  const advance = ms => {
    time += ms;
    for (const [key, expiry] of expiries) if (time >= expiry) {
      store.delete(key);
      expiries.delete(key);
    }
  };
  function command([op, key, ...args]) {
    switch (op) {
      case "GET": return store.get(key) ?? null;
      case "INCR": {
        const count = Number(store.get(key) ?? 0) + 1;
        store.set(key, count);
        return count;
      }
      case "EXPIRE":
        expiries.set(key, time + args[0] * 1000);
        return 1;
      case "SET":
        if (args.includes("NX") && store.has(key)) return null;
        store.set(key, args[0]);
        if (args.includes("EX")) command(["EXPIRE", key, args[args.indexOf("EX") + 1]]);
        return "OK";
      case "DEL":
        return [key, ...args].filter(k => {
          expiries.delete(k);
          return store.delete(k);
        }).length;
      case "ZADD":
        if (args.includes("XX") && !jobs.has(args.at(-1))) return 0;
        jobs.set(args.at(-1), args.at(-2));
        return 1;
      case "ZREM": return Number(jobs.delete(args[0]));
      case "ZRANGEBYSCORE":
        return [...jobs].filter(([, due]) => due <= args[1]).sort((a, b) => a[1] - b[1])
          .slice(args[3], args[3] + args[4]).map(([job]) => job);
      case "EVAL": {
        if (key.includes("return 'claimed'")) {
          const [count, receipt, ...buckets] = args;
          assert.equal(count, 4);
          if (store.has(receipt)) return store.get(receipt);
          if (buckets.some((bucket, i) => store.get(bucket) >= [12, 4, 500][i])) return "limited";
          buckets.forEach((bucket, i) => {
            command(["INCR", bucket]);
            command(["EXPIRE", bucket, [3600, 86400, 86400][i]]);
          });
          command(["SET", receipt, "processing", "EX", 45]);
          return "claimed";
        }
        if (key.includes("== 'accepted'")) {
          const [count, receipt, staff, queue, pending, row, due, job, invite] = args;
          assert.equal(count, 4);
          if (store.get(receipt) === "accepted") return 0;
          command(["SET", staff, row, "EX", 259200]);
          command(["ZADD", queue, due, job]);
          if (invite === "yes") command(["SET", pending, row, "EX", 172800]);
          command(["SET", receipt, "accepted", "EX", 259200]);
          return 1;
        }
        // Model the atomic compare-and-consume used for a single-use confirmation.
        const [count, pending, active, queue, expected, record, due, job] = args;
        assert.equal(count, 3);
        assert.match(key, /redis.call\('GET'/);
        if (store.get(pending) !== expected) return 0;
        command(["DEL", pending]);
        command(["SET", active, record, "EX", 14 * 86400]);
        command(["ZADD", queue, due, job]);
        return 1;
      }
      default: throw new Error("Unexpected Redis command " + op);
    }
  }
  async function request(url, init) {
    assert.equal(init.method, "POST");
    assert.equal(init.redirect, "error");
    assert.equal(init.cache, "no-store");
    const headers = new Headers(init.headers);
    const body = JSON.parse(init.body);
    if (url === "https://queue.invalid/multi-exec") {
      assert.equal(headers.get("authorization"), "Bearer mock-queue");
      transactions.push(body);
      if (options.queueError) return Response.json([{ error: "test failure" }]);
      const accepting = body.some(([op, key]) => op === "EVAL" && key.includes("== 'accepted'"));
      if ((failures[0] === "store-accepted" && accepting) ||
          (failures[0] === "store-delivered" && body.some(([op]) => op === "ZREM"))) {
        failures.shift();
        return Response.json({ error: "unavailable" }, { status: 503 });
      }
      const results = body.map(cmd => ({ result: command(cmd) }));
      if (failures[0] === "lost-acceptance" && accepting) {
        failures.shift();
        await options.afterAcceptance();
        throw new Error("Connection lost after Redis committed");
      }
      return Response.json(results);
    }
    assert.equal(url, "https://api.resend.com/emails");
    assert.equal(headers.get("authorization"), "Bearer mock-resend");
    const key = headers.get("idempotency-key");
    assert.match(key, /^(report|alert|first|second)-[a-f0-9]{64}$/);
    attempts.push({ key, body });
    if (key.startsWith("report-") && options.beforeAccept) await options.beforeAccept();
    if (failures.length && key.startsWith(failures[0])) {
      failures.shift();
      return Response.json({ error: "temporarily unavailable" }, { status: 503 });
    }
    if (accepted.has(key)) assert.deepEqual(body, accepted.get(key));
    else {
      accepted.set(key, body);
      outbox.push(body);
    }
    return Response.json({ id: "fake-" + key });
  }
  const service = leadService({ ...config, ...options.config }, { now: () => time, request });
  return { ...service, advance, attempts, outbox, jobs, store, failures, transactions };
}

test("secrets, production switches and exact cron bearer authorisation", () => {
  assert.equal(config.enabled, true);
  assert.equal(config.redis, "https://queue.invalid");
  for (const patch of [
    { CRON_SECRET: "too short" }, { UPSTASH_REDIS_REST_TOKEN: "" },
    { UPSTASH_REDIS_REST_URL: "http://queue.invalid" }, { UPSTASH_REDIS_REST_URL: "https://queue.invalid/x" },
  ]) assert.equal(leadConfig({ ...env, ...patch }), null);
  for (const patch of [
    { VERCEL_ENV: "preview" }, { VERCEL_ENV: "development" }, { RESEND_API_KEY: "" },
    { LEAD_EMAILS_ENABLED: "true" }, { RESEND_FROM: "" }, { RESEND_FROM: "onboarding@resend.dev" },
    { RESEND_FROM: "reports@example.org\nBcc: somebody@example.org" },
  ]) assert.equal(leadConfig({ ...env, ...patch }).enabled, false);
  const legacy = leadConfig({ ...env, UPSTASH_REDIS_REST_URL: "", UPSTASH_REDIS_REST_TOKEN: "",
    KV_REST_API_URL: "https://queue.invalid", KV_REST_API_TOKEN: "mock-queue" });
  assert.deepEqual(legacy, config);
  assert.equal(authorised("Bearer " + config.secret, config.secret), true);
  for (const header of [null, "", "Bearer " + config.secret.toUpperCase(), config.secret]) {
    assert.equal(authorised(header, config.secret), false);
  }
  assert.equal(authorised("Bearer short", "short"), false);
});

test("invalid requests cannot reach either provider and supplied results are ignored", async () => {
  const h = harness();
  for (const bad of [null, [], undefined, ...[
    { website: "bot" }, { email: "missing-domain" }, { email: email + "\nBcc: other@example.org" },
    { optedIn: "true" }, { slug: "wrong" }, { requestId: "not-a-uuid" }, { answers: {} },
    { answers: { ...example.answers, opening: "100" } }, { answers: { ...example.answers, extra: -1 } },
    { answers: { ...example.answers, extraField: 1 } },
  ].map(change => ({ ...example, ...change }))]) {
    await assert.rejects(h.submit(bad, ip), e => e instanceof RequestError && e.status === 400);
  }
  assert.equal(h.attempts.length + h.transactions.length, 0);
  const parsed = parseReport({ ...example, result: { value: "spoof" } });
  assert.equal(parsed.email, email);
  assert.equal(parsed.result.value, "£67.89");
});

test("one-off report includes the figures, alerts the team privately and never sends a follow-up", async () => {
  const h = harness();
  const input = { ...example, optedIn: false };
  await h.submit(input, ip);
  const [report, alert] = h.outbox;
  assert.equal(h.outbox.length, 2);
  assert.deepEqual(report.to, [email]);
  assert.equal(report.reply_to, CONTACT_EMAIL);
  assert.equal(report.from, env.RESEND_FROM);
  for (const body of [report.html, report.text]) {
    assert.match(body, /£4,567\.89/);
    assert.match(body, /£67\.89/);
    assert.doesNotMatch(body, /action=confirm|cal\.com|follow-up/);
  }
  assert.deepEqual(alert.to, [CONTACT_EMAIL]);
  assert.equal(alert.reply_to, email);
  assert.ok(alert.text.includes(email));
  assert.match(alert.text, /Report only/);
  assert.doesNotMatch(JSON.stringify([alert, report.subject, h.transactions]), /£|4567\.89|192\.0\.2\.50/);
  assert.equal(h.jobs.size, 0);
  h.advance(8 * day);
  assert.deepEqual(await h.drain(), { sent: 0, failed: 0 });
  assert.equal(h.outbox.length, 2);
});

test("a retry uses the same provider idempotency key while a new request is distinct", async () => {
  const h = harness();
  await h.submit(example, ip);
  await h.submit(example, ip);
  assert.equal(h.outbox.length, 2);
  assert.equal(new Set(h.attempts.filter(a => a.key.startsWith("report-")).map(a => a.key)).size, 1);
  await h.submit({ ...example, requestId: example.requestId.replace("12345678", "22345678") }, ip);
  assert.equal(h.outbox.length, 4);
  assert.notEqual(invitation(h.outbox[0]), invitation(h.outbox[2]));
  assert.equal(await h.preferences("confirm", invitation(h.outbox[0])), false);
  assert.equal(await h.preferences("confirm", invitation(h.outbox[2])), true);
});

test("a processing request is locked and replaying an accepted request cannot undo a stop", async () => {
  let ready = false;
  const started = Promise.withResolvers();
  const release = Promise.withResolvers();
  const h = harness({ beforeAccept: async () => { if (!ready) { ready = true; started.resolve(); await release.promise; } } });
  const first = h.submit(example, ip);
  await Promise.race([first, started.promise]);
  try {
    await assert.rejects(h.submit(example, ip), { status: 409 });
  } finally {
    release.resolve();
    await first;
  }
  const token = invitation(h.outbox[0]);
  assert.equal(await h.preferences("confirm", token), true);
  await h.preferences("stop", token.split(".")[0]);
  await h.submit(example, ip);
  assert.equal(await h.preferences("confirm", token), false);
  assert.equal(h.attempts.length, 2);
});

test("failed replacement preserves the last invitation and permits a retry", async () => {
  const h = harness();
  await h.submit(example, ip);
  const replacement = { ...example, requestId: "4" + example.requestId.slice(1) };
  h.failures.push("report-");
  await assert.rejects(h.submit(replacement, ip));
  assert.equal(await h.preferences("confirm", invitation(h.outbox[0])), true);
  await h.submit(replacement, ip);
  assert.equal(h.attempts[2].key, h.attempts[3].key);
  assert.equal(await h.preferences("confirm", invitation(h.outbox[2])), true);
  h.advance(2 * day);
  assert.equal((await h.drain()).sent, 1);
});

test("a temporary queue outage after acceptance retries the write only", async () => {
  const h = harness();
  h.failures.push("store-accepted");
  await h.submit(example, ip);
  assert.equal(h.failures.length, 0);
  assert.equal(h.attempts.length, 2);
  assert.equal(await h.preferences("confirm", invitation(h.outbox[0])), true);
});

test("a lost acceptance response cannot restore an invitation after confirmation and unsubscribe", async () => {
  const preferences = [];
  const h = harness({ afterAcceptance: async () => {
    const token = invitation(h.outbox[0]);
    preferences.push(await h.preferences("confirm", token));
    preferences.push(await h.preferences("stop", token.split(".")[0]));
  } });
  h.failures.push("lost-acceptance");
  await h.submit(example, ip);
  assert.deepEqual(preferences, [true, true]);
  assert.equal(h.failures.length, 0);
  assert.equal(await h.preferences("confirm", invitation(h.outbox[0])), false);
  h.advance(2 * day);
  assert.deepEqual(await h.drain(), { sent: 0, failed: 0 });
  assert.equal(h.attempts.length, 2);
});

test("a failed queue acknowledgement after staff or follow-up delivery retries only the write", async () => {
  const h = harness();
  h.failures.push("store-delivered");
  await h.submit(example, ip);
  assert.equal(h.jobs.size, 0);
  assert.ok(await h.preferences("confirm", invitation(h.outbox[0])));
  for (const delay of [2, 5]) {
    h.advance(delay * day);
    h.failures.push("store-delivered");
    assert.deepEqual(await h.drain(), { sent: 1, failed: 0 });
    assert.equal(h.failures.length, 0);
  }
  assert.equal(h.jobs.size, 0);
  assert.equal(h.attempts.length, 4);
});

test("confirmation is single-use under competition, then two mails run 2 and 7 days after confirmation", async () => {
  const h = harness();
  await h.submit(example, ip);
  const token = invitation(h.outbox[0]);
  assert.doesNotMatch(JSON.stringify(h.transactions), /4567\.89|£4,567\.89/);
  assert.equal(h.jobs.size, 0);
  h.advance(day);
  assert.equal(await h.preferences("confirm", token.split(".")[0] + "." + "0".repeat(64)), false);
  const outcomes = await Promise.all([h.preferences("confirm", token), h.preferences("confirm", token)]);
  assert.deepEqual(outcomes.sort(), [false, true]);
  assert.equal(await h.preferences("confirm", token), false);
  assert.ok([...h.store.values()].some(value => String(value).includes(optInText)));
  h.advance(2 * day - 1);
  assert.equal((await h.drain()).sent, 0);
  h.advance(1);
  const workers = await Promise.all([h.drain(), h.drain()]);
  assert.equal(workers[0].sent + workers[1].sent, 1);
  assert.equal(h.attempts.filter(a => a.key.startsWith("first-")).length, 1);
  h.advance(5 * day - 1);
  assert.equal((await h.drain()).sent, 0);
  h.advance(1);
  assert.deepEqual(await h.drain(), { sent: 1, failed: 0 });
  assert.equal(h.jobs.size, 0);
  assert.equal(h.outbox.length, 4);
  for (const follow of h.outbox.slice(2)) {
    assert.deepEqual(follow.to, [email]);
    const stop = "https://tryfigures.com/api/tools/preferences?action=stop&id=" + token.split(".")[0];
    assert.equal(follow.headers["List-Unsubscribe"], "<" + stop + ">");
    assert.equal(follow.headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
    assert.ok(follow.text.includes(stop));
    assert.doesNotMatch(JSON.stringify(follow), /4567\.89|£4,567\.89/);
  }
  assert.match(h.outbox[3].text, /cal\.com\/figures\/discoverycall/);
  h.advance(8 * day);
  assert.equal((await h.drain()).sent, 0);
  assert.ok(!JSON.stringify([...h.store]).includes(email));
});

test("stopping cancels active and pending mail and works even with sending paused", async () => {
  const h = harness();
  await h.submit(example, ip);
  const token = invitation(h.outbox[0]);
  assert.equal(await h.preferences("confirm", token), true);
  h.advance(2 * day);
  assert.equal((await h.drain()).sent, 1);
  await h.submit({ ...example, requestId: example.requestId.replace("12345678", "32345678") }, ip);
  const next = invitation(h.outbox[3]);
  assert.equal(await h.preferences("stop", "broken"), false);
  assert.equal(await h.preferences("stop", token.split(".")[0]), true);
  assert.equal(await h.preferences("confirm", next), false);
  h.advance(5 * day);
  assert.equal((await h.drain()).sent, 0);
  assert.equal(h.jobs.size, 0);
  const paused = harness({ config: { enabled: false } });
  await assert.rejects(paused.submit(example, ip), { status: 503 });
  await assert.rejects(paused.drain(), /paused/);
  assert.equal(await paused.preferences("confirm", token), false);
  assert.equal(await paused.preferences("stop", token.split(".")[0]), true);
  assert.equal(paused.attempts.length, 0);
});

test("expired confirmations and abandoned sequences never send stale tips", async () => {
  const pending = harness();
  await pending.submit(example, ip);
  pending.advance(2 * day);
  assert.equal(await pending.preferences("confirm", invitation(pending.outbox[0])), false);
  assert.equal(pending.jobs.size, 0);
  const active = harness();
  await active.submit(example, ip);
  assert.equal(await active.preferences("confirm", invitation(active.outbox[0])), true);
  active.advance(15 * day);
  assert.deepEqual(await active.drain(), { sent: 0, failed: 0 });
  assert.equal(active.jobs.size, 0);
  assert.equal(active.outbox.length, 2);
});

test("delivery errors propagate, failed team alerts and follow-ups retry with stable keys", async () => {
  const blocked = harness({ queueError: true });
  await assert.rejects(blocked.submit(example, ip));
  assert.equal(blocked.attempts.length, 0);
  const rejected = harness();
  rejected.failures.push("report-");
  await assert.rejects(rejected.submit(example, ip));
  assert.equal(rejected.jobs.size + rejected.outbox.length, 0);
  const h = harness();
  h.failures.push("alert-");
  await h.submit(example, ip);
  assert.equal(h.outbox.length, 1);
  assert.equal(h.jobs.size, 1);
  h.advance(hour);
  assert.deepEqual(await h.drain(), { sent: 1, failed: 0 });
  assert.equal(h.attempts[1].key, h.attempts[2].key);
  assert.equal(await h.preferences("confirm", invitation(h.outbox[0])), true);
  h.advance(2 * day);
  h.failures.push("first-");
  assert.deepEqual(await h.drain(), { sent: 0, failed: 1 });
  h.advance(hour - 1);
  assert.equal((await h.drain()).sent, 0);
  h.advance(1);
  assert.deepEqual(await h.drain(), { sent: 1, failed: 0 });
  assert.equal(h.attempts[3].key, h.attempts[4].key);
  assert.equal(h.outbox.length, 3);
});

test("normalised recipient and IP rate limits reject additional messages", async () => {
  const h = harness();
  for (let i = 0; i < 4; i++) await h.submit({ ...example, requestId: i + example.requestId.slice(1) }, ip);
  await assert.rejects(h.submit({ ...example, email, requestId: "4" + example.requestId.slice(1) }, ip), { status: 429 });
  // Retrying a completed request at the daily limit must still report success.
  await h.submit(example, ip);
  assert.equal(h.attempts.length, 8);
  const totalKey = [...h.store.keys()].find(k => k.includes(":total:"));
  assert.equal(h.store.get(totalKey), 4);
  const shared = harness();
  for (let i = 0; i < 12; i++) await shared.submit({ ...example, email: i + email }, ip);
  await assert.rejects(shared.submit({ ...example, email: "next" + email }, ip), { status: 429 });
  shared.advance(hour);
  await shared.submit({ ...example, email: "next" + email }, ip);
  assert.equal(shared.outbox.length, 26);
});
