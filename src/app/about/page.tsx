import Link from "next/link";
import type { Metadata } from "next";
import { ArrowDown } from "lucide-react";
import { IntroFilm } from "@/components/Hero";
import { BookButton, Booking } from "@/components/landing/LeadSections";
import s from "@/components/landing/Landing.module.css";

export const metadata: Metadata = {
  title: { absolute: "Joshua Lee, ICAS Chartered Accountant | Figures" },
  alternates: { canonical: "/about" },
  description:
    "Josh co-founded Figures in 2022. EY Turnaround & Restructuring, Barclays, Crown Agents Bank. Credit Suisse, Metro Bank, Lloyds, UBS. Fractional CFO and accounting for UK founders.",
};

export default function AboutPage() {
  return <div className={s.page}>
    <div className={`${s.wrap} ${s.hero}`}>
      <div className={s.copy}>
        <p className={s.brow}>Josh Lee · ICAS Chartered Accountant</p>
        <h1>Meet <mark>Josh</mark></h1>
        <p>Josh co-founded Figures in 2022 to give small business owners the kind of financial advice he’d seen big companies rely on at EY.</p>
        <div className={s.actions}>
          <BookButton /><a className={s.textLink} href="#story">More about Josh <ArrowDown size={17} aria-hidden /></a>
        </div>
      </div>
      <IntroFilm />
    </div>
    <section id="story" className={s.paper}>
      <div className={`${s.wrap} ${s.info}`}>
        <h2>Before Figures</h2>
        <p>At EY, Josh worked in Turnaround and Restructuring on engagements including Credit Suisse, Metro Bank and Lloyds Bank. He trained in Assurance, auditing businesses including UBS and Mizuho Investment Bank, and worked in management accounting at Barclays and Crown Agents Bank.</p>
        <h2>What that means for your business</h2>
        <p>Today, the team of three works with founders across the UK. Alongside accounting and tax, we help owners make sense of their monthly results, plan for growth and decide when they can afford to hire.</p>
        <div><Link className={s.textLink} href="/services">Explore our services</Link></div>
      </div>
    </section>
    <Booking prompt="Bring a question about your accounts or a decision you’re weighing up." />
  </div>;
}
