import type { ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, Phone, Plus } from "lucide-react";
import { CAL_LINK, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_TEL, SERVICES } from "@/lib/constants";
import s from "./Enquiry.module.css";

function BookCall() {
  return (
    <a className={s.book} href={CAL_LINK} target="_blank" rel="noopener noreferrer">
      <CalendarDays size={21} aria-hidden /> Book a free call
    </a>
  );
}

export function EnquiryHero({ eyebrow, title, intro, secondary, children }: {
  eyebrow: ReactNode;
  title: ReactNode;
  intro: string;
  secondary: { path: string; label: string };
  children: ReactNode;
}) {
  return (
    <div className={s.hero}>
      <div>
        <div className={s.eyebrow}>{eyebrow}</div>
        <h1>{title}</h1>
        <p>{intro}</p>
        <div className={s.actions}>
          <BookCall />
          <Link href={secondary.path} className={s.textLink}>{secondary.label}</Link>
        </div>
      </div>
      {children}
    </div>
  );
}

export function CallBanner() {
  return (
    <section className={s.banner}>
      <div className={s.row}>
        <h2>Let’s talk about your business.</h2>
        <div className={s.actions}>
          <BookCall />
          <a href={`tel:${CONTACT_PHONE_TEL}`} className={s.textLink}>
            <Phone size={18} aria-hidden /> {CONTACT_PHONE_DISPLAY}
          </a>
        </div>
      </div>
    </section>
  );
}

export function Questions({ items }: { items: { q: string; a: string }[] }) {
  return (
    <section className={s.row}>
      <h2>Frequently asked questions</h2>
      <div>
        {items.map(({ q, a }) => (
          <details key={q}>
            <summary>{q}<Plus aria-hidden /></summary>
            <p>{a}</p>
          </details>
        ))}
      </div>
    </section>
  );
}

export function ServiceLinks({ area }: { area: string }) {
  return (
    <section className={s.row} id="location-services-heading">
      <h2>Accounting services for businesses in {area}</h2>
      <ul className={s.list}>
        {SERVICES.map(({ id, title }) => (
          <li key={id}>
            <Link href={`/services/${id}`}>{title}<ArrowUpRight size={20} aria-hidden /></Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
