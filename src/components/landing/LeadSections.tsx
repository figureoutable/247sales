import Link from "next/link";
import { ArrowUpRight, CalendarDays, Mail } from "lucide-react";
import { BookingFrame } from "@/components/CalEmbed";
import { CAL_LINK, CONTACT_EMAIL } from "@/lib/constants";
import s from "./Landing.module.css";

export function BookButton({ href = "#book", children = "Book a free call" }: {
  href?: string; children?: React.ReactNode;
}) {
  return <a className={s.primary} href={href}><CalendarDays size={20} aria-hidden />{children}</a>;
}

export function Booking({ prompt }: {prompt: string}) {
  return (
    <section id="book" className={s.booking} aria-labelledby="booking-title">
      <div className={s.wrap}>
        <div className={s.bookingHead}>
          <div><h2 id="booking-title">Book a free call</h2><p>{prompt}</p></div>
          <a className={s.textLink} href={CAL_LINK} target="_blank" rel="noopener noreferrer">
            Open calendar in a new tab <ArrowUpRight size={17} aria-hidden />
          </a>
        </div>
        <BookingFrame className={s.calendar} />
      </div>
    </section>
  );
}

export function EnquiryStrip({ title, body }: {title: string; body: string}) {
  return (
    <section className={s.strip}>
      <div className={s.wrap}>
        <div><h2>{title}</h2><p>{body}</p></div>
        <div className={s.actions}>
          <BookButton href={CAL_LINK} />
          <Link href="/contact" className={s.textLink}>Send a message <ArrowUpRight size={18} aria-hidden /></Link>
        </div>
      </div>
    </section>
  );
}

export function CampaignFooter() {
  return <footer className={s.campaignFoot}>
    <div className={s.wrap}>
      <span>Figures &amp; Finance Limited</span>
      <a href={`mailto:${CONTACT_EMAIL}`}><Mail size={17} aria-hidden />{CONTACT_EMAIL}</a>
      <a href="/privacypolicy">Privacy policy</a>
    </div>
  </footer>;
}
