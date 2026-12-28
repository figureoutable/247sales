import type { Metadata } from "next";
import { Phone } from "lucide-react";
import { ContactForm } from "@/components/ContactForm";
import { Booking, BookButton } from "@/components/landing/LeadSections";
import { CONTACT_PHONE_DISPLAY, CONTACT_PHONE_TEL } from "@/lib/constants";
import s from "@/components/landing/Landing.module.css";

export const metadata: Metadata = {
  title: "Contact a Chartered Accountant in Surrey & London",
  alternates: { canonical: "/contact" },
  description: "Get in touch with Figures. Send a message or schedule a discovery call. UK accounting and advisory for founders and small businesses.",
};

export default function ContactPage() {
  return <div className={s.page}>
    <div className={`${s.wrap} ${s.hero}`}>
      <div className={s.copy}>
        <p className={s.brow}>Get in touch with Figures</p>
        <h1>What’s on <br/><mark>your mind?</mark></h1>
        <p>Whether you’re changing accountants or planning your next hire, tell us a little about your business and what you need help with.</p>
        <div className={s.actions}>
          <BookButton />
          <a className={s.textLink} href={`tel:${CONTACT_PHONE_TEL}`}><Phone size={17} aria-hidden />{CONTACT_PHONE_DISPLAY}</a>
        </div>
      </div>
      <ContactForm align="left" />
    </div>
    <Booking prompt="Choose a time to speak to Josh about your business." />
  </div>;
}
