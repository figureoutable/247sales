import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY } from "../../../lib/constants.ts";

export async function POST(request: Request) {
  try {
    const body: unknown = await request.json().catch(() => null);
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return Response.json({ error: "Invalid contact details" }, { status: 400 });
    }
    const { name, email, message } = body as { name?: string; email?: string; message?: string };

    if (typeof name !== "string" || !name.trim() || name.length > 150 || /[\r\n]/.test(name) ||
        typeof email !== "string" || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email.trim()) || /[,;\r\n]/.test(email) || email.length > 254 ||
        typeof message !== "string" || !message.trim() || message.length > 12000) {
      return Response.json({ error: "Missing fields" }, { status: 400 });
    }

    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey) {
      const sender = process.env.RESEND_FROM?.trim();
      const from = sender && !/@resend\.dev>?$/i.test(sender) ? sender : `Figures <${CONTACT_EMAIL}>`;
      const headers = {
        "Content-Type": "application/json",
        Authorization: `Bearer ${resendKey}`,
      } as const;

      const staffRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers,
        body: JSON.stringify({
          from,
          to: [CONTACT_EMAIL],
          reply_to: email.trim(),
          subject: `Contact form: ${name}`,
          text: `From: ${name} <${email}>\n\n${message}`,
        }),
      });
      if (!staffRes.ok) {
        return Response.json({ error: "We couldn’t send your message. Please email us directly." }, { status: 502 });
      }

      const thankYouText = `Hello,

Thank you for contacting Figures. We’ve received your enquiry and will be in touch shortly.

In the meantime, feel free to reply to this email or give us a call on ${CONTACT_PHONE_DISPLAY}.

Speak soon,

Josh Lee
Figures
${CONTACT_EMAIL}`;

      const thankRes = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers,
        body: JSON.stringify({
          from,
          to: [email.trim()],
          reply_to: CONTACT_EMAIL,
          subject: "Thank you for your enquiry",
          text: thankYouText,
        }),
      }).catch(() => null);
      if (!thankRes?.ok) {
        console.error("Contact form acknowledgement could not be delivered.");
      }
    } else {
      return Response.json({ error: "The contact form is unavailable. Please email us directly." }, { status: 503 });
    }

    return Response.json({ ok: true });
  } catch {
    return Response.json({ error: "Could not send your message." }, { status: 500 });
  }
}
