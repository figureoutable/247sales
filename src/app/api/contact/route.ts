import { NextResponse } from "next/server";
import { CONTACT_EMAIL, CONTACT_PHONE_DISPLAY } from "@/lib/constants";

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { name, email, message } = body as { name?: string; email?: string; message?: string };

    if (typeof name !== "string" || !name.trim() || name.length > 150 || /[\r\n]/.test(name) ||
        typeof email !== "string" || !/^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/.test(email.trim()) || email.length > 254 ||
        typeof message !== "string" || !message.trim() || message.length > 12000) {
      return NextResponse.json({ error: "Missing fields" }, { status: 400 });
    }

    const resendKey = process.env.RESEND_API_KEY;
    if (resendKey) {
      const from = process.env.RESEND_FROM ?? "Figures Contact Form <onboarding@resend.dev>";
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
        return NextResponse.json({ error: "We couldn’t send your message. Please email us directly." }, { status: 502 });
      }

      const thankYouText = `Hi ${name.trim()},

Thank you for reaching out to Figures, we've received your enquiry and will be in touch shortly.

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
      return NextResponse.json({ error: "The contact form is unavailable. Please email us directly." }, { status: 503 });
    }

    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Could not send your message." }, { status: 500 });
  }
}
