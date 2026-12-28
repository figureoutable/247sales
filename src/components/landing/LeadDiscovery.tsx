"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowRight, ArrowUpRight, CalendarDays, Clock3, Percent, TrendingUp, Wallet } from "lucide-react";
import s from "./Landing.module.css";
import home from "./Priorities.module.css";

const paths = [
  {
    title: "Save time", Icon: Clock3,
    headline: "Get your evenings back.",
    description: "Still matching receipts after work? We’ll handle the bookkeeping, payroll and VAT returns, and tell you when we need something from you.",
    action: "Calculate your admin time", href: "/tools/bookkeeping-time",
    questions: ["Which jobs still take up your evenings?", "How much time do you spend on them each month?", "What would you like to hand over first?"],
  },
  {
    title: "Save tax", Icon: Percent,
    headline: "Are you missing any expenses?",
    description: "We’ll go through your business costs with you, check which reliefs might apply and explain what records you’ll need for your return.",
    action: "Review business expenses", href: "/tax-deductible-expenses",
    questions: ["Which expenses are you unsure about?", "How do you record business purchases today?", "What do you want to check before your next return?"],
  },
  {
    title: "Plan for growth", Icon: TrendingUp,
    headline: "Can you afford your next hire?",
    description: "We’ll work out how many extra sales would cover a new salary. Then we can try different start dates and see what happens to your bank balance.",
    action: "Explore CFO support", href: "/fractionalcfo",
    questions: ["What’s the next big decision for your business?", "How much would it cost upfront?", "What would need to change for it to pay off?"],
  },
  {
    title: "Improve cash flow", Icon: Wallet,
    headline: "Know what’s safe to spend.",
    description: "We’ll map out when customers are likely to pay, when your bills are due and how much to set aside for tax. You’ll see any gaps early.",
    action: "Check your cash flow", href: "/tools/cash-flow",
    questions: ["When does cash usually run low?", "Which payments tend to arrive late?", "What’s the next big bill you need to cover?"],
  },
];

export function LeadDiscovery({ homepage = false }: { homepage?: boolean }) {
  const [index, setIndex] = useState(0);
  const choice = paths[index];
  const keys = (
    <div className={homepage ? home.keys : s.keys} role="group" aria-label="Choose your priority">
      {paths.map(({title, Icon}, i) =>
        <button key={title} type="button" aria-controls="priority-response" aria-pressed={index === i} onClick={() => setIndex(i)}>
          <Icon size={24} strokeWidth={1.8} aria-hidden />{title}
          {homepage && <span className={home.arrow} aria-hidden><ArrowRight size={21} /></span>}
        </button>)}
    </div>
  );
  const questions = <ol>{choice.questions.map(question => <li key={question}>{question}</li>)}</ol>;
  const tool = <Link className={s.textLink} href={choice.href}>{choice.action} <ArrowUpRight size={17} aria-hidden /></Link>;

  if (homepage) return (
    <section className={home.band} id="services" aria-labelledby="priority-title">
      <div className={home.wrap}>
        <div className={home.chooser}>
          <h2 id="priority-title">What’s your <span>priority?</span></h2>
          {keys}
          <Link className={home.all} href="/services">All services <ArrowUpRight size={18} aria-hidden /></Link>
        </div>
        <div className={home.sheet} id="priority-response" aria-live="polite" aria-atomic="true">
          <div className={home.response} key={index}>
            <h3>{choice.headline}</h3>
            <p>{choice.description}</p>
            <div className={home.questions}>
              <h4>Three questions for our call</h4>
              {questions}
            </div>
            <div className={home.actions}>
              <a className={home.book} href="#book"><CalendarDays size={18} aria-hidden /> Book a free call</a>
              {tool}
            </div>
          </div>
        </div>
      </div>
    </section>
  );

  return <section className={s.discovery} aria-label="Plan your discovery call">
    <h2>What’s your priority?</h2>
    {keys}
    <div aria-live="polite" aria-atomic="true" className={s.prompts} id="priority-response">
      <h3>Questions for our call</h3>
      {questions}
      {tool}
    </div>
  </section>;
}
