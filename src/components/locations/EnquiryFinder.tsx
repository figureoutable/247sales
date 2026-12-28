"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, Clock3, Receipt, Search, TrendingUp, Wallet } from "lucide-react";
import s from "./Enquiry.module.css";

const priorities = [
  { label: "Save time", icon: Clock3, service: "Bookkeeping & Xero", id: "bookkeeping-xero",
    copy: "Hand over the receipts, invoices and bank reconciliations that eat into your week." },
  { label: "Save tax", icon: Receipt, service: "Statutory Accounts & Tax", id: "statutory-accounts-tax",
    copy: "Review your expenses and get a clearer picture of your tax bill before year end." },
  { label: "Plan for growth", icon: TrendingUp, service: "Fractional CFO", id: "fractional-cfo",
    copy: "Work through the costs of a new hire, a funding round or your next big investment." },
  { label: "Manage cash", icon: Wallet, service: "Cash Flow Management", id: "cash-flow-management",
    copy: "See which weeks look tight and when to chase invoices or adjust spending." },
];

export function ServiceFinder() {
  const [choice, setChoice] = useState(0);
  const selected = priorities[choice];
  return (
    <section className={s.console} aria-labelledby="service-finder">
      <h2 id="service-finder">What’s your priority?</h2>
      <div className={s.keys} role="group" aria-labelledby="service-finder">
        {priorities.map(({ label, icon: Icon }, i) => (
          <button key={label} type="button" aria-pressed={choice === i} onClick={() => setChoice(i)}>
            <Icon size={21} strokeWidth={1.9} aria-hidden /> {label}
          </button>
        ))}
      </div>
      <div aria-live="polite" aria-atomic="true" className={s.match}>
        <p>{selected.copy}</p>
        <Link href={`/services/${selected.id}`}>{selected.service} <ArrowRight size={21} aria-hidden /></Link>
      </div>
    </section>
  );
}

type Place = { name: string; href: string };
const normalise = (name: string) => name.toLowerCase().replace(/[\s-]/g, "");

export function AreaFinder({ places }: { places: Place[] }) {
  const [query, setQuery] = useState("");
  const matches = places.filter(({ name }) => normalise(name).includes(normalise(query)));
  return (
    <section className={s.console} aria-labelledby="area-finder">
      <h2 id="area-finder">Find your area</h2>
      <label className={s.search}>
        <Search size={21} aria-hidden />
        <input type="search" value={query} placeholder="Search by town" aria-label="Search by town"
          onChange={(e) => setQuery(e.target.value)} />
      </label>
      <span role="status" className="sr-only">{matches.length} {matches.length === 1 ? "area" : "areas"} found</span>
      {matches.length ? (
        <ul className={s.places}>
          {matches.map(({ name, href }) => (
            <li key={href}><Link href={href}>{name}<ArrowUpRight size={17} aria-hidden /></Link></li>
          ))}
        </ul>
      ) : (
        <div className={s.match}>
          <p>We also work remotely. Tell us where you’re based and what you need help with.</p>
          <Link href="/contact">Contact Figures <ArrowRight size={21} aria-hidden /></Link>
        </div>
      )}
    </section>
  );
}
