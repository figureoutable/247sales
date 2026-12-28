"use client";

import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { useState } from "react";
import s from "./CustomFinancialDashboardsTeaser.module.css";

const scenarios = [
  {
    tab: "Products", name: "Product sales", label: "Extra items sold", rate: "Average price per item",
    question: "What if you sold", noun: "item", max: 100, start: 20, price: "50",
  },
  {
    tab: "Services", name: "Client work", label: "New clients", rate: "First month’s fee per client",
    question: "What if you took on", noun: "client", max: 20, start: 3, price: "500",
  },
];

const reports = [
  ["Ecommerce management report", "ecommerce-management-report-sample", "sample-ecommerce-management-report"],
  ["Agency budget & forecast", "marketing-agency-budget-financial-plan", "sample-marketing-agency-forecast"],
  ["Invoice finance review", "invoice-finance-report", "sample-invoice-finance-review"],
];

function pounds(pence: number) {
  return "£" + (pence / 100).toLocaleString("en-GB", {
    minimumFractionDigits: pence % 100 ? 2 : 0, maximumFractionDigits: 2,
  });
}

function defaults(example: typeof scenarios[number]) {
  return { count: example.start, price: example.price, error: "" };
}

export function CustomFinancialDashboardsTeaser() {
  const [active, setActive] = useState(0);
  const [values, setValues] = useState(() => scenarios.map(defaults));
  const scenario = scenarios[active];
  const { count, price, error } = values[active];
  const quantity = `${count} more ${scenario.noun}${count === 1 ? "" : "s"}`;
  // Calculate in pence so decimal unit prices add up exactly.
  const pence = Math.round(Number(price) * 100);
  const total = count * pence;
  const amount = error ? "—" : (total ? "+" : "") + pounds(total);
  const unchanged = !error && count === scenario.start && Number(price) === Number(scenario.price);

  function update(change: Partial<typeof values[number]>) {
    setValues(previous => previous.map((value, i) => i === active ? { ...value, ...change } : value));
  }

  return (
    <section className={s.lab} id="dashboards" aria-label="Try a financial dashboard">
      <div className={s.grid}>
        <div className={s.intro}>
          <div className={s.toggle} role="group" aria-label="What do you sell?">
            {scenarios.map(({ tab }, i) =>
              <button key={tab} type="button" aria-pressed={i === active}
                aria-controls="scenario-question sales-receipt" onClick={() => setActive(i)}>
                {tab}
              </button>
            )}
          </div>
          <h2 id="scenario-question">{scenario.question} <em>{quantity}</em> this month?</h2>
          <p>Our custom dashboards let you test ideas with your own numbers. Set your price and move the slider to see how monthly revenue changes.</p>
          <div className={s.links}>
            <Link href="/finance-dashboard">Try a full dashboard</Link>
            <a href="#book">Ask about my business</a>
          </div>
        </div>
        <div className={s.slot}>
          <div className={s.slip} id="sales-receipt">
            <div className={s.heading}>
              <strong>{scenario.name}</strong>
              <span>{unchanged ? "Example figures" : "Your figures"}</span>
            </div>
            <label className={s.quantity} htmlFor="change-value">
              {scenario.label}<b aria-hidden>{count}</b>
            </label>
            <input id="change-value" className={s.slider} type="range" min={0} max={scenario.max}
              value={count} onChange={e => update({ count: e.currentTarget.valueAsNumber })}
              aria-valuetext={quantity + " this month"} aria-describedby="case-result"
              style={{ backgroundSize: `${count / scenario.max * 100}% 5px, 100% 5px` }} />
            <div className={s.limits} aria-hidden><span>0</span><span>{scenario.max}</span></div>
            <label className={s.rate}>
              <span>{scenario.rate}<span className="sr-only"> in pounds</span></span>
              <span className={s.price}>
                <span aria-hidden>£</span>
                <input key={active} type="number" inputMode="decimal" min="0" max="999999.99"
                  step="0.01" autoComplete="off" required value={price}
                  aria-invalid={!!error} aria-describedby="price-hint"
                  onFocus={e => e.currentTarget.select()}
                  onKeyDown={e => { if (e.key === "Enter" && !error) e.currentTarget.blur(); }}
                  onChange={e => {
                    const { value, validity } = e.currentTarget;
                    update({
                      price: value,
                      error: validity.valid ? "" : validity.stepMismatch
                        ? "Use up to two decimal places." : "Enter an amount from £0 to £999,999.99.",
                    });
                  }} />
              </span>
            </label>
            <p className={s.error} role="alert" id="price-hint" hidden={!error}>{error}</p>
            <div className={s.sum} id="case-result" role="status" aria-atomic="true">
              Extra revenue this month
              <strong data-length={amount.length > 12 ? "long" : amount.length > 8 ? "medium" : "short"}>{amount}</strong>
            </div>
            <div className={s.end}>
              <span>{!error && `${count} × ${pounds(pence)}`}</span>
              <button type="button" onClick={() => update(defaults(scenario))}>Reset</button>
            </div>
          </div>
        </div>
      </div>
      <details className={s.samples}>
        <summary>See sample reports <span>PDF</span><Plus aria-hidden strokeWidth={1.6} /></summary>
        <div>
          {reports.map(([title, file, image]) =>
            <a key={file} href={`/sample-reports/${file}.pdf`} target="_blank" rel="noopener noreferrer">
              <Image src={`/sample-reports/${image}.png`} alt="" width={1024} height={576}
                sizes="(min-width: 700px) 28vw, 90vw" />
              {title}
            </a>
          )}
        </div>
      </details>
    </section>
  );
}
