// Optional end-to-end route test. Requires redis-server and redis-cli 7+.
// No external calls, account credentials, public test routes or shared database.
import assert from "node:assert/strict";
import { spawn, execFileSync } from "node:child_process";
import { randomBytes, randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { POST as report } from "../../src/app/api/tools/report/route.ts";
import { POST as update, GET as view } from "../../src/app/api/tools/preferences/route.ts";
import { GET as worker } from "../../src/app/api/tools/follow-ups/route.ts";
import { CONTACT_EMAIL } from "../../src/lib/constants.ts";

const host = "127.0.0.1";
const socket = createServer().listen(0, host);
await once(socket, "listening");
const port = String(socket.address().port);
await new Promise(resolve => socket.close(resolve));
const dir = mkdtempSync(join(tmpdir(), "figures-redis-"));
const password = randomBytes(32).toString("hex");
const server = spawn("redis-server", [
  "--bind", host, "--port", port, "--dir", dir, "--save", "", "--appendonly", "no",
  "--requirepass", password, "--loglevel", "warning",
], { stdio: "inherit" });
const exited = once(server, "exit").catch(() => { throw Error("Install redis-server and redis-cli to run this test."); });
const cli = commands => {
  const input = ["MULTI", ...commands.map(c => c.map(v => JSON.stringify(String(v))).join(" ")), "EXEC", ""].join("\n");
  const result = execFileSync("redis-cli", ["--json", "-h", host, "-p", port], {
    env: { PATH: process.env.PATH, REDISCLI_AUTH: password }, stdio: ["pipe", "pipe", "pipe"],
    encoding: "utf8", input,
  });
  const parsed = JSON.parse(result.trim().split("\n").at(-1));
  assert.ok(Array.isArray(parsed) && parsed.length === commands.length);
  return parsed;
};

const base = "https://tryfigures.com";
const day = 86_400_000;
const address = "visitor@example.org";
const secret = randomBytes(32).toString("hex");
const config = {
  VERCEL_ENV: "production", CRON_SECRET: secret, LEAD_EMAILS_ENABLED: "1",
  RESEND_FROM: "Example <staff@example.org>", RESEND_API_KEY: "mock",
  UPSTASH_REDIS_REST_URL: "https://queue.invalid", UPSTASH_REDIS_REST_TOKEN: "mock",
};
const outbox = [], keys = new Set();
const beforeFetch = globalThis.fetch, beforeNow = Date.now;
const previous = process.env;
let time = Date.now();

async function check() {
  process.env = { ...previous, ...config };
  Date.now = () => time;
  globalThis.fetch = async (url, init) => {
    if (url === config.UPSTASH_REDIS_REST_URL + "/multi-exec") {
      assert.doesNotMatch(init.body, /4567\.89|4,567|opening|receipts/);
      return Response.json(cli(JSON.parse(init.body)).map(result => ({ result })));
    }
    assert.equal(url, "https://api.resend.com/emails");
    const key = init.headers["Idempotency-Key"];
    assert.ok(key && !keys.has(key));
    keys.add(key);
    outbox.push(JSON.parse(init.body));
    return Response.json({ id: "simulated" });
  };
  const data = { slug: "cash-flow", email: address, optedIn: true, website: "", requestId: randomUUID(),
    answers: { opening: 4567.89, receipts: 3000, payments: 2000, extra: 6500, when: 1 } };
  const send = (origin = base) => report(new Request(base + "/api/tools/report", {
    method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(data),
  }));
  const cron = base + "/api/tools/follow-ups";
  async function drain() {
    const res = await worker(new Request(cron, { headers: { authorization: "Bearer " + secret } }));
    assert.equal(res.status, 200);
    return (await res.json()).sent;
  }
  const link = (i, action) => outbox[i].text.split("\n").find(s => s.includes("?action=" + action));
  const post = url => update(new Request(url, { method: "POST" }));
  assert.equal((await worker(new Request(cron))).status, 401);
  assert.equal((await send("https://example.org")).status, 403);
  assert.equal((await send()).status, 200);
  assert.equal((await send()).status, 200);
  assert.equal(outbox.length, 2);
  assert.deepEqual(outbox[0].to, [address]);
  assert.deepEqual(outbox[1].to, [CONTACT_EMAIL]);
  assert.doesNotMatch(outbox[1].text, /4,567/);
  const confirm = link(0, "confirm");
  assert.equal(view(new Request(confirm)).status, 200);
  assert.equal(await drain(), 0);
  assert.equal((await post(confirm)).status, 200);
  assert.equal((await post(confirm)).status, 410);
  for (const wait of [2, 5]) {
    time += wait * day - 1;
    assert.equal(await drain(), 0);
    time++;
    assert.equal(await drain(), 1);
    assert.equal(await drain(), 0);
  }
  assert.equal(outbox.length, 4);
  const stop = link(2, "stop");
  assert.equal(outbox[2].headers["List-Unsubscribe"], "<" + stop + ">");
  assert.equal(outbox[3].headers["List-Unsubscribe-Post"], "List-Unsubscribe=One-Click");
  data.requestId = randomUUID();
  assert.equal((await send()).status, 200);
  assert.equal((await post(link(4, "confirm"))).status, 200);
  process.env.LEAD_EMAILS_ENABLED = "0";
  assert.equal((await post(stop)).status, 200);
  process.env.LEAD_EMAILS_ENABLED = "1";
  time += 7 * day;
  assert.equal(await drain(), 0);
  assert.equal(outbox.length, 6);
  console.log("PASS: Redis, request deduplication, consent, cron, day 2/7, unsubscribe during pause. No real email.");
}

try {
  await Promise.race([exited.then(() => { throw Error("Redis stopped before startup"); }), (async () => {
    for (let n = 0; n < 50; n++) {
      try { if (cli([["PING"]])[0] === "PONG") return; } catch { /* starting */ }
      await delay(60);
    }
    throw Error("Cannot start isolated Redis test instance");
  })()]);
  await check();
} finally {
  Date.now = beforeNow;
  globalThis.fetch = beforeFetch;
  process.env = previous;
  server.kill("SIGTERM");
  await exited;
  rmSync(dir, { recursive: true, force: true });
}
