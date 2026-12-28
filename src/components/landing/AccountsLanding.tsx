import Link from "next/link";
import { ArrowDown, Check } from "lucide-react";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { ContactForm } from "@/components/ContactForm";
import { Testimonials } from "@/components/Testimonials";
import { BookButton, Booking, CampaignFooter } from "./LeadSections";
import { LeadFilm } from "./LeadFilm";
import { LeadDiscovery } from "./LeadDiscovery";
import s from "./Landing.module.css";

export function AccountsLanding({ campaign = false }: { campaign?: boolean }) {
  const calendar = <Booking prompt="Tell us what’s taking up your time and what you’d like us to take care of." />;
  return <>
    <Header hideMainNav />
    <main className={s.page}>
      <section className={`${s.wrap} ${s.hero}`}>
        <div className={s.copy}>
          <p className={s.brow}>{campaign ? "Accounts and tax for UK businesses" : "Chartered accountants in Surrey"}</p>
          <h1>{campaign ? <>Accounts &amp; tax filed in <mark>21 days</mark> or you don’t pay a penny.</> :
            <>Your accounts <br/>&amp; tax, <mark>sorted.</mark></>}</h1>
          <p>We handle your bookkeeping, payroll and tax. As a client, you’ll get a reply within <strong>48&nbsp;hours</strong> or you get £50 off your next bill.</p>
          <div className={s.actions}>
            <BookButton />
            <a className={s.textLink} href={campaign ? "#priorities" : "#how"}>{campaign ? "Plan my call" : "See how it works"}<ArrowDown size={18} aria-hidden /></a>
          </div>
        </div>
        {campaign ? <LeadFilm /> : <LeadDiscovery />}
      </section>
      <div className={s.facts}>
        <ul className={s.wrap}>
          {["Open 8am to 8pm", "Fixed fees from day one", "EY-trained chartered accountants"].map(text =>
            <li key={text}><Check strokeWidth={2.4} size={22} aria-hidden />{text}</li>)}
        </ul>
      </div>
      {!campaign && calendar}
      <section id={campaign ? "priorities" : "how"} className={`${s.wrap} ${s.split}`}>
        {campaign ? <LeadDiscovery /> : <LeadFilm />}
        <div>
          <h2>{campaign ? <>Make the first call <mark>yours.</mark></> : <>From receipts to <mark>returns.</mark></>}</h2>
          <p className={s.subtitle}>{campaign
            ? "Choose the outcome that matters most to you. You’ll get three questions to help you prepare for our conversation."
            : "We keep your books up to date, run payroll and prepare your VAT returns and year-end accounts. If you’re changing accountants, we can handle the handover too."}</p>
          <div className={s.actions}><BookButton /><Link className={s.textLink} href="/checklists">Get a free checklist</Link></div>
        </div>
      </section>
      <Testimonials compact />
      {campaign ? calendar : <div className={`${s.wrap} ${s.split}`}><div>
        <h2>Prefer to <mark>write?</mark></h2><p className={s.subtitle}>Send us your question and let us know when you need help.</p>
      </div><ContactForm align="left" /></div>}
    </main>
    {campaign ? <CampaignFooter /> : <Footer />}
  </>;
}
