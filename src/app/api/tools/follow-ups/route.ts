import { authorised, leadConfig, leadService } from "../../../../lib/lead-service.ts";

export const maxDuration = 90;
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const config = leadConfig();
  const headers = { "Cache-Control": "private, no-store" };
  if (!config || !authorised(request.headers.get("authorization"), config.secret))
    return new Response(null, { status: 401, headers });
  if (!config.enabled) return Response.json({ paused: true }, { headers });
  try {
    const result = await leadService(config).drain();
    return Response.json(result, { status: result.failed ? 502 : 200, headers });
  } catch {
    return Response.json({ error: "Follow-up queue unavailable." }, { status: 503, headers });
  }
}
