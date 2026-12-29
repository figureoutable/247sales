import { leadConfig, leadService, RequestError } from "../../../../lib/lead-service.ts";

export const maxDuration = 60;
const headers = { "Cache-Control": "no-store" };
const failure = (error: string, status: number) => Response.json({ error }, { headers, status });

export async function POST(request: Request) {
  const config = leadConfig();
  if (!config?.enabled) return failure("Report emails are currently paused. You can still save your report here.", 503);
  // Behind the production proxy, request.url can have an internal host. Do not
  // infer the public origin from caller-supplied Host or forwarding headers.
  const expectedOrigin = process.env.VERCEL_ENV === "production" ? "https://tryfigures.com" : new URL(request.url).origin;
  if (request.headers.get("origin") !== expectedOrigin) return failure("Please request your report on the Figures website.", 403);
  if (request.headers.get("content-type")?.split(";")[0] !== "application/json") return failure("Use the report form.", 415);
  const size = Number(request.headers.get("content-length"));
  if (size > 4096) return failure("Request too large.", 413);
  try {
    const reader = request.body?.getReader();
    if (!reader) return failure("Missing report details.", 400);
    let bytes = 0;
    const decoder = new TextDecoder();
    let raw = "";
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 4096) { await reader.cancel(); return failure("Request too large.", 413); }
      raw += decoder.decode(value, { stream: true });
    }
    let data;
    try { data = JSON.parse(raw + decoder.decode()); }
    catch { return failure("Check your report details.", 400); }
    const ip = request.headers.get("x-vercel-forwarded-for")?.split(",")[0].trim() ||
      request.headers.get("x-real-ip") || "unknown";
    await leadService(config).submit(data, ip);
    return Response.json({ ok: true }, { headers });
  } catch (error) {
    if (error instanceof RequestError) return failure(error.message, error.status);
    return failure("We couldn’t send your report. Please try again or save a copy here.", 502);
  }
}
