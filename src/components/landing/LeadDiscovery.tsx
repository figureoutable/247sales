"use client";

import Link from "next/link";
import { useState } from "react";
import { ArrowUpRight, ChartNoAxesCombined, Clock3, ReceiptText, Wallet } from "lucide-react";
import s from "./Landing.module.css";

const paths = [
  { title: "Save time", Icon: Clock3, action: "Calculate your admin time", href: "/tools/bookkeeping-time",
    questions: ["Which jobs still take up your evenings?", "How much time do you spend on them each month?", "What would you like to hand over first?"] },
  { title: "Save tax", Icon: ReceiptText, action: "Review business expenses", href: "/tax-deductible-expenses",
    questions: ["Which expenses are you unsure about?", "How do you record business purchases today?", "What do you want to check before your next return?"] },
  { title: "Plan for growth", Icon: ChartNoAxesCombined, action: "Explore CFO support", href: "/fractionalcfo",
    questions: ["What’s the next big decision for your business?", "How much would it cost upfront?", "What would need to change for it to pay off?"] },
  { title: "Improve cash flow", Icon: Wallet, action: "Check your cash flow", href: "/tools/cash-flow",
    questions: ["When does cash usually run low?", "Which payments tend to arrive late?", "What’s the next big bill you need to cover?"] },
];

export function LeadDiscovery() {
  const [index, setIndex] = useState(0);
  const choice = paths[index];

  return <section className={s.discovery} aria-label="Plan your discovery call">
    <h2>What’s your priority?</h2>
    <div className={s.keys} role="group" aria-label="Choose your priority">
      {paths.map(({title, Icon}, i) =>
        <button key={title} type="button" aria-pressed={index === i} onClick={() => setIndex(i)}>
          <Icon size={24} aria-hidden />{title}
        </button>)}
    </div>
    <div aria-live="polite" aria-atomic="true" className={s.prompts}>
      <h3>Questions for our call</h3>
      <ol>{choice.questions.map(question => <li key={question}>{question}</li>)}</ol>
      <Link className={s.textLink} href={choice.href}>{choice.action} <ArrowUpRight size={17} aria-hidden /></Link>
    </div>
  </section>;
}
