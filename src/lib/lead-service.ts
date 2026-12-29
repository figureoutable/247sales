// Server only. Never put financial inputs in the queue, URL, logs or staff alert.
import { createHmac, timingSafeEqual } from "node:crypto";
import { getTool, calculate, type Answers, type ToolSlug } from "./tools.ts";
import { inputRows, optInText } from "./tool-inputs.ts";
import { followupEmail, reportEmail, staffEmail } from "./lead-emails.ts";
import { CONTACT_EMAIL } from "./constants.ts";

const day = 86_400_000;
const prefix = "figures:leads:v1:";
const queue = prefix + "due";
const website = "https://tryfigures.com";
const emailFormat = /^[a-z0-9_+.'%-]+@[a-z0-9-]+(?:\.[a-z0-9-]+)+$/i;
type Config = { redis: string; token: string; secret: string; key: string; from: string; enabled: boolean };
type RecordData = { email: string; slug: ToolSlug; nonce: string; requested: number; optedIn: boolean };
type Command = (string | number)[];
type Mail = ReturnType<typeof reportEmail>;
type Runtime = { now?: () => number; request?: typeof fetch };
export class RequestError extends Error {
  status: number;
  constructor(message: string, status: number) { super(message); this.status = status; }
}

export function leadConfig(env = process.env): Config | null {
  const redis = env.UPSTASH_REDIS_REST_URL || env.KV_REST_API_URL;
  const token = env.UPSTASH_REDIS_REST_TOKEN || env.KV_REST_API_TOKEN;
  const secret = env.CRON_SECRET;
  if (!secret || secret.length < 32 || !redis || !/^https:\/\/[A-Za-z0-9.-]+\/?$/.test(redis) || !token) return null;
  const from = env.RESEND_FROM || "";
  const key = env.RESEND_API_KEY || "";
  const enabled = env.LEAD_EMAILS_ENABLED === "1" && !!key && !!from && !/resend\.dev|[\r\n]/i.test(from)
    && (!env.VERCEL_ENV || env.VERCEL_ENV === "production");
  return { redis: redis.replace(/\/$/, ""), token, secret, from, key, enabled };
}

export function authorised(header: string | null, secret: string) {
  const provided = Buffer.from(header || "");
  const expected = Buffer.from("Bearer " + secret);
  return secret.length >= 32 && provided.length === expected.length && timingSafeEqual(provided, expected);
}

export function parseReport(data: unknown) {
  const invalid = new RequestError("Check your email address and calculator entries.", 400);
  if (!data || typeof data !== "object" || Array.isArray(data)) throw invalid;
  const { email, slug, answers, optedIn, website: trap, requestId } = data as Record<string, unknown>;
  if (typeof email !== "string" || !emailFormat.test(email.trim()) || email.length > 254 || trap ||
    typeof optedIn !== "boolean" || typeof slug !== "string" || typeof requestId !== "string" ||
    !/^[a-f0-9-]{36}$/i.test(requestId)) throw invalid;
  const tool = getTool(slug);
  if (!tool) throw invalid;
  try {
    const result = calculate(tool.slug, answers as Answers);
    const fields = inputRows(tool, answers as Answers);
    return { tool, result, fields, optedIn, requestId, email: email.trim().toLowerCase() };
  } catch { throw invalid; }
}

// Reuse a prior acceptance even when the address has since reached the daily limit.
// A rejected address or IP must not consume the shared allowance for other leads.
const reserveReport = `
  local state = redis.call('GET', KEYS[1])
  if state then return state end
  local limits = {12, 4, 500}
  for i, limit in ipairs(limits) do
    if tonumber(redis.call('GET', KEYS[i+1]) or '0') >= limit then return 'limited' end
  end
  for i, ttl in ipairs({3600, 86400, 86400}) do
    redis.call('INCR', KEYS[i+1])
    redis.call('EXPIRE', KEYS[i+1], ttl)
  end
  redis.call('SET', KEYS[1], 'processing', 'EX', 45)
  return 'claimed'`;

// A lost response may mean the write already succeeded. Never recreate a
// consumed invitation or overwrite a newer one when retrying that write.
const acceptReport = `
  if redis.call('GET', KEYS[1]) == 'accepted' then return 0 end
  redis.call('SET', KEYS[2], ARGV[1], 'EX', 259200)
  redis.call('ZADD', KEYS[3], ARGV[2], ARGV[3])
  if ARGV[4] == 'yes' then redis.call('SET', KEYS[4], ARGV[1], 'EX', 172800) end
  redis.call('SET', KEYS[1], 'accepted', 'EX', 259200)
  return 1`;

// Compare and consume the exact opt-in in a single operation. Stale links and link
// scanners cannot resubscribe a recipient or revive an older follow-up sequence.
const activate = `
  if redis.call('GET', KEYS[1]) ~= ARGV[1] then return 0 end
  redis.call('DEL', KEYS[1])
  redis.call('SET', KEYS[2], ARGV[2], 'EX', 1209600)
  redis.call('ZADD', KEYS[3], ARGV[3], ARGV[4])
  return 1`;

export function leadService(config: Config, runtime: Runtime = {}) {
  const request = runtime.request || fetch;
  const now = runtime.now || Date.now;
  const digest = (text: string) => createHmac("sha256", config.secret).update(text).digest("hex");
  const preference = (action: string, id: string) => website + "/api/tools/preferences?action=" + action + "&id=" + id;
  const active = (id: string) => prefix + "active:" + id;
  const pending = (id: string) => prefix + "pending:" + id;
  const staff = (nonce: string) => prefix + "staff:" + nonce;

  async function transaction(...commands: Command[]) {
    const res = await request(config.redis + "/multi-exec", {
      method: "POST", headers: { Authorization: "Bearer " + config.token, "Content-Type": "application/json" },
      redirect: "error", signal: AbortSignal.timeout(4500), cache: "no-store", body: JSON.stringify(commands),
    });
    if (!res.ok) throw new Error("Queue unavailable");
    const rows: { result: unknown; error?: string }[] = await res.json();
    if (!Array.isArray(rows) || rows.length !== commands.length || rows.some(r => !r || r.error || !("result" in r)))
      throw new Error("Queue command failed");
    return rows.map(row => row.result);
  }

  async function send(to: string, mail: Mail, key: string, replyTo = CONTACT_EMAIL, stop?: string) {
    if (!config.enabled) throw new Error("Email is paused");
    const response = await request("https://api.resend.com/emails", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(8000), cache: "no-store",
      headers: { Authorization: "Bearer " + config.key, "Content-Type": "application/json", "Idempotency-Key": key },
      body: JSON.stringify({ from: config.from, to: [to], reply_to: replyTo, ...mail,
        headers: stop ? { "List-Unsubscribe": "<" + stop + ">", "List-Unsubscribe-Post": "List-Unsubscribe=One-Click" } : undefined }),
    });
    if (!response.ok || !(await response.json()).id) throw new Error("Email provider did not accept the request");
  }

  // Only replay idempotent bookkeeping after a provider has accepted a message.
  async function commitDelivery(...commands: Command[]) {
    try { await transaction(...commands); }
    catch { await transaction(...commands); }
  }

  async function submit(payload: unknown, ip: string) {
    if (!config.enabled) throw new RequestError("Report emails are currently paused.", 503);
    const { tool, result, fields, optedIn, requestId, email } = parseReport(payload);
    const id = digest("recipient:" + email);
    const nonce = digest(JSON.stringify([id, tool.slug, fields, optedIn, requestId]));
    const row: RecordData = { email, slug: tool.slug, requested: now(), optedIn, nonce };
    const confirm = optedIn ? preference("confirm", id + "." + nonce) : undefined;
    const receipt = prefix + "request:" + nonce;
    const ipKey = prefix + "ip:" + digest(ip) + ":" + Math.floor(row.requested / 3600000);
    const mailKey = prefix + "address:" + id + ":" + Math.floor(row.requested / day);
    const totalKey = prefix + "total:" + Math.floor(row.requested / day);
    const [state] = await transaction(["EVAL", reserveReport, 4, receipt, ipKey, mailKey, totalKey]);
    if (state === "accepted") return;
    if (state === "limited")
      throw new RequestError("Too many report requests. Please try again later.", 429);
    if (state !== "claimed")
      throw new RequestError("Your report is still being prepared. Please wait a moment.", 409);
    try {
      await send(email, reportEmail(tool, result, confirm, fields), "report-" + nonce);
    } catch (error) {
      await transaction(["DEL", receipt]);
      throw error;
    }
    const job = "staff:" + id + ":" + nonce;
    try {
      await commitDelivery(["EVAL", acceptReport, 4, receipt, staff(nonce), queue, pending(id),
        JSON.stringify(row), now(), job, optedIn ? "yes" : "no"]);
    } catch {
      console.error("Figures report accepted but follow-up queue unavailable.");
      throw new RequestError("Your report was accepted, but we couldn’t save your email preferences. Please contact Josh for help.", 503);
    }
    try { await deliver(job); }
    catch {
      // Preserve the accepted report status. Failed notifications stay queued for retry.
      console.error("Figures staff alert delayed. Check the report queue and email provider.");
    }
  }

  async function preferences(action: string, token: string) {
    if (action === "stop" && /^[a-f0-9]{64}$/.test(token)) {
      // Remove both the current subscription and any outstanding invitations.
      // Queued jobs only contain opaque IDs and become ineligible immediately.
      await transaction(["DEL", active(token), pending(token)]);
      return true;
    }
    if (action !== "confirm" || !config.enabled || !/^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(token)) return false;
    const [id, nonce] = token.split(".");
    const [raw] = await transaction(["GET", pending(id)]);
    if (typeof raw !== "string") return false;
    const row: RecordData = JSON.parse(raw);
    if (row.nonce !== nonce || !row.optedIn || now() - row.requested >= 2 * day) return false;
    const record = JSON.stringify({ ...row, confirmed: now(), consent: optInText });
    const [changed] = await transaction(["EVAL", activate, 3, pending(id), active(id), queue,
      raw, record, now() + 2 * day, "first:" + id + ":" + nonce]);
    return changed === 1;
  }

  async function deliver(job: string) {
    const [stage, id, nonce] = job.split(":");
    const internal = stage === "staff";
    const key = internal ? staff(nonce) : active(id);
    const [locked, raw] = await transaction(["SET", prefix + "lock:" + job, "1", "NX", "EX", 120], ["GET", key]);
    if (!locked) return false;
    const row = typeof raw === "string" ? JSON.parse(raw) : null;
    const tool = row && getTool(row.slug);
    if (!tool || row.nonce !== nonce || (!internal && (!row.confirmed || !row.optedIn))) {
      await transaction(["ZREM", queue, job]);
      return false;
    }
    if (internal) {
      await send(CONTACT_EMAIL, staffEmail(tool, row.email, row.optedIn), "alert-" + nonce, row.email);
      await commitDelivery(["ZREM", queue, job], ["DEL", key]);
    } else {
      const stop = preference("stop", id);
      await send(row.email, followupEmail(tool, stage === "first" ? 1 : 2, stop), stage + "-" + nonce, CONTACT_EMAIL, stop);
      const commands: Command[] = [["ZREM", queue, job]];
      if (stage === "first") commands.push(["ZADD", queue, now() + 5 * day, "second:" + id + ":" + nonce]);
      await commitDelivery(...commands);
    }
    return true;
  }

  async function drain() {
    if (!config.enabled) throw new Error("Email is paused");
    const [jobs] = await transaction(["ZRANGEBYSCORE", queue, "-inf", now(), "LIMIT", 0, 70]);
    if (!Array.isArray(jobs)) throw new Error("Invalid queue response");
    // Leave time for the last in-flight email, queue writes and retries.
    const start = now();
    let sent = 0, failed = 0;
    for (const job of jobs) {
      if (now() - start > 50000) break;
      try {
        if (await deliver(job)) {
          sent++;
          if (jobs.length > 1) await new Promise(resolve => setTimeout(resolve, 510));
        }
      } catch {
        // Move transient failures behind the other due jobs, retaining the same idempotency key.
        await transaction(["ZADD", queue, "XX", now() + 3600000, job]);
        failed++;
      }
    }
    return { sent, failed };
  }

  return { submit, preferences, drain };
}
