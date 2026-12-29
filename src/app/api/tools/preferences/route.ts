import { leadConfig, leadService } from "../../../../lib/lead-service.ts";

// Standalone, deliberately outside the analytics/marketing layout. A mail scanner's
// GET must never sign up a recipient. The one-click unsubscribe header uses POST.
function page(heading: string, text: string, button?: string, status = 200) {
  return new Response(`<!doctype html><html lang="en-GB"><head><meta charset="utf-8">
    <meta name="viewport" content="width=device-width, initial-scale=1"><title>${heading} | Figures</title>
    <style>body{background:#f4f6f1;color:#111612;font:18px/1.55 system-ui;margin:12vh auto;padding:0 24px;max-width:520px}
    b{font-size:26px;letter-spacing:-1px}h1{font-size:clamp(32px,6vw,48px);line-height:1.08;letter-spacing:-.05em}
    button{padding:15px 24px;border:none;border-radius:30px;background:#c8fb39;color:#111612;font:inherit;font-weight:700;cursor:pointer}
    a{color:inherit}small{display:block;margin-top:30px}</style></head><body><b>figures</b>
    <h1>${heading}</h1><p>${text}</p>${button ? `<form method="post"><button>${button}</button></form>` : ""}
    <small>Need help? <a href="mailto:joshua@tryfigures.com">joshua@tryfigures.com</a></small></body></html>`, {
    status, headers: {
      "Content-Type": "text/html; charset=utf-8", "Cache-Control": "private, no-store",
      "X-Robots-Tag": "noindex, nofollow", "Referrer-Policy": "no-referrer",
      "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; frame-ancestors 'none'; base-uri 'none'",
    },
  });
}

function params(request: Request) {
  const url = new URL(request.url);
  const action = url.searchParams.get("action");
  const id = url.searchParams.get("id") || "";
  if (action === "stop" && /^[a-f0-9]{64}$/.test(id) ||
      action === "confirm" && /^[a-f0-9]{64}\.[a-f0-9]{64}$/.test(id)) return { action, id };
}

const invalid = () => page("This link is no longer active", "Use the link in your most recent report. Confirmation links expire after 48 hours and work once.", undefined, 410);

export function GET(request: Request) {
  const input = params(request);
  if (!input) return invalid();
  return input.action === "stop"
    ? page("Stop follow-up emails?", "You can still request a report whenever you need one.", "Unsubscribe")
    : page("Get two follow-up emails?", "Figures will send you a practical tip in about two days and an invitation to book a call a few days later. You can unsubscribe at any time.", "Yes, send both emails");
}

export async function POST(request: Request) {
  const input = params(request);
  if (!input) return invalid();
  const config = leadConfig();
  if (!config || (process.env.VERCEL_ENV && process.env.VERCEL_ENV !== "production") ||
    (input.action === "confirm" && !config.enabled))
    return page("Email preferences unavailable", "Please try again later or email Josh for help.", undefined, 503);
  try {
    const ok = await leadService(config).preferences(input.action, input.id);
    if (!ok) return invalid();
    return input.action === "stop"
      ? page("You’re unsubscribed", "We’ve stopped your Figures tool follow-ups.")
      : page("You’re all set", "Look out for the first of your two emails in a couple of days.");
  } catch {
    return page("We couldn’t update your preferences", "Please try again or contact Josh below.", undefined, 503);
  }
}
