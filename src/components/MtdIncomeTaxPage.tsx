"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowUpRight, CalendarDays, ChevronDown, RotateCcw } from "lucide-react";
import { CalEmbed } from "@/components/CalEmbed";
import { CAL_LINK } from "@/lib/constants";
import s from "./TaxResources.module.css";

const PHASES = [
  { year: "2024/25", threshold: 50000, from: "6 April 2026" },
  { year: "2025/26", threshold: 30000, from: "6 April 2027" },
  { year: "2026/27", threshold: 20000, from: "6 April 2028" },
] as const;

const STEPS = [
  {
    title: "Check if it applies to you",
    description: "Compare your gross income from self-employment and property to the thresholds above.",
    ours: false,
  },
  {
    title: "Choose MTD software and set up",
    description: "You'll need software that can keep digital records and send updates to HMRC. We can help you choose and set this up.",
    ours: false,
  },
  {
    title: "We'll request to become your agent",
    description: "We'll send a simple HMRC authorisation request and ask for access to your software. Once you approve both, we can handle MTD filings on your behalf. Existing clients usually already have this in place.",
    ours: true,
  },
  {
    title: "We draft each quarterly update",
    description: "Four times a year we prepare a short summary of your income and expenses. We share the draft with you for review.",
    ours: true,
  },
  {
    title: "You confirm the draft with us",
    description: "We walk through the figures together so you're happy everything looks right before anything is sent.",
    ours: false,
  },
  {
    title: "We submit to HMRC",
    description: "Once you've confirmed, we send the quarterly update on your behalf.",
    ours: true,
  },
  {
    title: "Confirm everything at year end",
    description: "We prepare your year-end tax return in compatible software and check it with you before filing.",
    ours: true,
  },
] as const;

const FAQS = [
  {
    question: "Is the threshold based on turnover or profit?",
    answer:
      "Turnover, your gross income before expenses. For example, £90,000 turnover with £10,000 profit still puts you over the £50,000 threshold, even though your actual taxable profit is well below it. Check the income figure on your tax return.",
  },
  {
    question: "I have both rental income and a business, do I need to do this twice?",
    answer:
      "Add the two sources together when checking the threshold. We help you report them separately.",
  },
  {
    question: "What happens if I miss the 7 August deadline?",
    answer:
      "No penalty points apply for late quarterly updates in the first year, 2026/27. Penalties still apply to late tax returns and late payments though, so it's still worth getting done.",
  },
  {
    question: "What software do I need?",
    answer:
      "Any HMRC-recognised MTD-compatible software — for example Xero. We'll help you choose and get it set up.",
  },
  {
    question: "Does a quarterly update mean I pay tax four times a year?",
    answer:
      "No. Quarterly updates don't calculate or trigger a tax bill. Your usual Self Assessment payment dates still apply.",
  },
  {
    question: "What if my income drops below the threshold next year?",
    answer:
      "You stay on MTD until your qualifying income has been below the threshold for three consecutive tax years.",
  },
  {
    question: "Are other income streams like dividends in scope for MTD?",
    answer:
      "Dividends, savings interest and pension income are dealt with on your year-end tax return. Quarterly updates cover self-employment and property income only.",
  },
] as const;

function parseIncome(value: string) {
  const amount = value.trim().replace(/^£\s*/, "");
  if (!/^(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d{0,2})?$/.test(amount)) return null;
  const parsed = Number(amount.replaceAll(",", ""));
  return parsed <= Number.MAX_SAFE_INTEGER / 100 ? parsed : null;
}

export function MtdIncomeTaxPage() {
  const [selected, setSelected] = useState(1);
  const [incomeInput, setIncomeInput] = useState("");
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const phase = PHASES[selected];
  const income = parseIncome(incomeInput);
  const invalid = !!incomeInput.trim() && income === null;
  const above = income !== null && income > phase.threshold;

  return (
    <div className={s.page}>
      <div className={s.wrap}>
        <header className={s.intro}>
          <h1>Making Tax Digital for <span>Income Tax.</span></h1>
          <p>Check the income threshold for your tax year if you’re a sole trader or landlord.</p>
        </header>
        <section id="thresholds" className={s.checker} aria-label="Making Tax Digital threshold checker">
          <div className={s.controls}>
            <h2>Which tax return?</h2>
            <div className={s.keys} role="group" aria-label="Tax return year">
              {PHASES.map(({ year }, i) => (
                <button key={year} type="button" aria-pressed={i === selected}
                  onClick={() => { if (i !== selected) { setSelected(i); setIncomeInput(""); } }}>
                  {year}
                </button>
              ))}
            </div>
            <label className={s.fieldLabel} htmlFor="mtd-gross-income">Gross income for {phase.year}</label>
            <p id="mtd-hint">Add your self-employment and property income before expenses.</p>
            <div className={s.input}>
              <span aria-hidden>£</span>
              <input id="mtd-gross-income" inputMode="decimal" type="text" placeholder="45,000"
                value={incomeInput} onChange={event => setIncomeInput(event.target.value)}
                onBlur={() => {
                  if (income !== null) setIncomeInput(income.toLocaleString("en-GB", { maximumFractionDigits: 2 }));
                }}
                aria-invalid={invalid} aria-describedby={invalid ? "mtd-hint mtd-error" : "mtd-hint"} />
              {incomeInput && <button type="button" aria-label="Reset income" onClick={() => setIncomeInput("")}>
                <RotateCcw size={18} aria-hidden />
              </button>}
            </div>
            {invalid && <p className={s.error} id="mtd-error" role="alert">Enter a positive amount or zero, with up to two decimal places.</p>}
          </div>
          <div className={s.slot}>
            <div className={s.paper}>
              <div><strong>figures</strong><span>MTD · {phase.year}</span></div>
              <div role="status" aria-atomic="true">
                <p>{income === null ? "Income threshold" : above ? "Above the threshold" : "At or below the threshold"}</p>
                <h3><span>{above ? phase.from : "£" + phase.threshold.toLocaleString("en-GB")}</span></h3>
                <p>{income === null
                  ? "Enter your income to check whether it exceeds this year’s threshold."
                  : above
                    ? "This is the start date linked to this return. Check earlier years in case you already qualify."
                    : "This figure alone doesn’t trigger a start date. Check the other tax years separately."}</p>
              </div>
              <a className={s.button} href="#contact"><CalendarDays size={20} aria-hidden />Talk to Josh</a>
            </div>
          </div>
        </section>

        <section className={s.info}>
          <h2>Dates to check</h2>
          <div>
            <table className={s.dates} aria-label="Income thresholds and start dates">
              <thead><tr><th>Tax year</th><th>Qualifying income</th><th>Start date</th></tr></thead>
              <tbody>{PHASES.map(({year, threshold, from}, i) => (
                <tr key={year} data-active={i === selected}>
                  <th scope="row">{year}</th><td>Over £{threshold.toLocaleString("en-GB")}</td><td>{from}</td>
                </tr>
              ))}</tbody>
            </table>
            <p className={s.note}>This checks one year at a time. Your earlier returns, registration and any exemptions also matter.</p>
            <a className={s.textLink} href="https://www.gov.uk/guidance/find-out-if-and-when-you-need-to-use-making-tax-digital-for-income-tax">
              Check eligibility on GOV.UK <ArrowUpRight size={17} aria-hidden />
            </a>
          </div>
        </section>
        <section className={s.info}>
          <h2>Who does what?</h2>
          <ol className={s.steps}>
            {STEPS.map(({title, description, ours}, i) => (
              <li key={title}>
                <span aria-hidden>{i + 1}</span>
                <div><strong>{ours ? "Figures" : "You"}</strong>
                  <h3>{title}</h3>
                  <p>{description}</p>
                </div>
              </li>
            ))}
          </ol>
        </section>
        <section className={s.info}>
          <h2>Common questions</h2>
          <div>
            {FAQS.map(({question, answer}, index) => {
              const open = openFaq === index;
              return <div key={question} className={s.row}>
                <h3><button type="button" aria-expanded={open} aria-controls={"faq-" + index}
                  onClick={() => setOpenFaq(open ? null : index)}>
                  {question}<ChevronDown size={21} aria-hidden />
                </button></h3>
                <p id={"faq-" + index} hidden={!open}>{answer}</p>
              </div>;
            })}
          </div>
        </section>
        <section id="contact" className={s.contact}>
          <div className={s.cta}>
            <div><h2>Talk it through with Josh</h2>
              <p>Bring your return to a free call. We’ll help you work out which dates apply to you.</p>
            </div>
            <a className={s.button} href={CAL_LINK}>Open calendar <ArrowUpRight size={21} aria-hidden /></a>
          </div>
          <CalEmbed />
          <p>Prefer email? <Link href="/contact" className={s.textLink}>Get in touch</Link></p>
        </section>
        <p className={s.disclaimer}>This checker offers general guidance. Rules and thresholds can change.
          Ask a qualified adviser about your own circumstances before relying on the result.</p>
      </div>
    </div>
  );
}
