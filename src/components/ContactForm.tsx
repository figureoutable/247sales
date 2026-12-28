"use client";

import s from "./landing/Contact.module.css";
import { useState } from "react";
import { CONTACT_EMAIL } from "@/lib/constants";

type ContactFormProps = {
  align?: "center" | "left";
};

export function ContactForm({ align = "center" }: ContactFormProps) {
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");
  const [errorDetail, setErrorDetail] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const data = new FormData(form);
    setStatus("sending");
    setErrorDetail(null);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: data.get("name"),
          email: data.get("email"),
          message: data.get("message"),
        }),
      });
      if (res.ok) {
        setStatus("sent");
        form.reset();
        return;
      }
      let message = `Request failed (${res.status}).`;
      try {
        const data = (await res.json()) as { error?: unknown };
        if (typeof data.error === "string" && data.error.trim()) message = data.error.trim();
      } catch {
        /* keep default */
      }
      setErrorDetail(message);
      setStatus("error");
    } catch {
      setErrorDetail("Network error — could not reach the server. Check your connection and try again.");
      setStatus("error");
    }
  }

  const isLeft = align === "left";

  return (
    <div className={`${s.box} ${isLeft ? "text-left" : "text-center"}`}>
      <h2>Send a message</h2>
      <form
        onSubmit={handleSubmit}
        className="mt-6 space-y-4"
        aria-label="Contact form"
      >
        <div>
          <label htmlFor="name" className="block text-sm font-medium text-slate-700">
            Name
          </label>
          <input
            id="name"
            name="name"
            type="text"
            required
            autoComplete="name" maxLength={150}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-900 shadow-sm focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
        <div>
          <label htmlFor="email" className="block text-sm font-medium text-slate-700">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email" maxLength={254}
            className="mt-1 block w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-900 shadow-sm focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
        <div>
          <label htmlFor="message" className="block text-sm font-medium text-slate-700">
            Message
          </label>
          <textarea
            id="message"
            name="message"
            rows={4} maxLength={12000}
            required
            className="mt-1 block w-full rounded-lg border border-slate-300 px-4 py-3 text-slate-900 shadow-sm focus:border-primary focus:ring-1 focus:ring-primary"
          />
        </div>
        <button
          type="submit"
          disabled={status === "sending"}
          className="w-full rounded-full bg-black px-6 py-3 text-base font-semibold text-white transition-colors hover:bg-slate-800 disabled:opacity-70"
        >
          {status === "sending" ? "Sending…" : "Send message"}
        </button>
        {status === "sent" && (
          <p className="text-sm text-green-600" role="status">
            Thanks — we’ll be in touch soon.
          </p>
        )}
        {status === "error" && errorDetail && (
          <p
            className={`text-sm text-red-600 ${isLeft ? "text-left" : "text-center"} whitespace-pre-wrap break-words`}
            role="alert"
          >
            {errorDetail}{" "}
            <span className="text-slate-600">
              You can also email us at{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="font-medium text-black underline">
                {CONTACT_EMAIL}
              </a>
              .
            </span>
          </p>
        )}
      </form>
      <p className="mt-8 text-center text-sm text-slate-600">
        You can also email us directly at{" "}
        <a
          href={`mailto:${CONTACT_EMAIL}`}
          className="font-medium text-black hover:underline"
        >
          {CONTACT_EMAIL}
        </a>
      </p>
    </div>
  );
}
