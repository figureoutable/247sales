import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { CfoModel } from "@/components/landing/CfoModel";
import { LeadFilm } from "@/components/landing/LeadFilm";
import { BookButton, Booking, CampaignFooter } from "@/components/landing/LeadSections";
import { Header } from "@/components/Header";
import s from "@/components/landing/Landing.module.css";

export const metadata: Metadata = {
  title: "Fractional CFO for UK Startups & Scale-ups",
  alternates: { canonical: "/fractionalcfo" },
  description: "Senior finance leadership from £999 a month. Explore a cash flow scenario, view sample CFO reports and book a free call with Figures.",
};

const reports = [
  ["How are sales tracking?", "Ecommerce management report", "ecommerce-management-report-sample", "sample-ecommerce-management-report"],
  ["Can we get paid sooner?", "Invoice finance market review", "invoice-finance-report", "sample-invoice-finance-review"],
  ["What can we afford to spend?", "Marketing agency budget and forecast", "marketing-agency-budget-financial-plan", "sample-marketing-agency-forecast"],
];

export default function FractionalCFOPage() {
  return <>
    <Header hideMainNav />
    <main className={s.page}>
      <div className={`${s.wrap} ${s.hero}`}>
        <div className={s.copy}>
          <p className={s.brow}>Fractional CFO for UK founders</p>
          <h1>Your CFO, <br/>without the <br/><mark>full-time hire.</mark></h1>
          <p>Can you afford another hire? How long will your cash last? We build the forecasts and work through the decisions with you, from <strong>£999 a month.</strong></p>
          <div className={s.actions}>
            <BookButton />
            <a className={s.textLink} href="#reports">See sample reports <ArrowDown size={17} aria-hidden /></a>
          </div>
        </div>
        <CfoModel />
      </div>
      <section id="reports" className={s.paper}>
        <div className={s.wrap}>
          <h2>See a CFO’s work <mark>up close.</mark></h2>
          <p className={s.subtitle}>Open any sample report to see how we’d answer a real business question.</p>
          <div className={s.docs}>
            {reports.map(([question,title,file,image]) =>
              <a key={file} href={`/sample-reports/${file}.pdf`} target="_blank" rel="noopener noreferrer">
                <span className={s.sheet}><Image src={`/sample-reports/${image}.png`} fill sizes="(min-width: 800px) 30vw, 88vw" alt="" /></span>
                <h3>{question}</h3>
                <p>{title}</p>
                <strong>View PDF <ArrowUpRight size={18} aria-hidden /></strong>
              </a>)}
          </div>
        </div>
      </section>
      <section className={`${s.wrap} ${s.split}`}>
        <LeadFilm cfo />
        <div><h2>What would you ask your CFO?</h2>
          <p className={s.subtitle}>Bring one decision to the call. We’ll work out which numbers you need, what could change the outcome and what to track each month.</p>
          <div className={s.actions}>
            <BookButton />
            <Link className={s.textLink} href="/tools/cash-flow">Build a cash flow report <ArrowUpRight size={18} aria-hidden /></Link>
            <Link className={s.textLink} href="/finance-dashboard">Try a dashboard <ArrowUpRight size={18} aria-hidden /></Link>
          </div>
        </div>
      </section>
      <Booking prompt="Pick a time to talk through your plans with Josh." />
    </main>
    <CampaignFooter />
  </>;
}
