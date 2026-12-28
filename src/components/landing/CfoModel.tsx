"use client";

import { useState } from "react";
import { RotateCcw } from "lucide-react";
import { monthlySurplus, projectCash, scenarios, startingCash } from "@/lib/cfo-scenario";
import s from "./Landing.module.css";

const gbp = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 });

export function CfoModel() {
  const [index, setIndex] = useState(0);
  const [amount, setAmount] = useState<number>(scenarios[0].initial);
  const scenario = scenarios[index];
  const { balances, closing, baseline, difference } = projectCash(amount * scenario.direction);
  const min = Math.min(...balances, 0);
  const max = Math.max(baseline, closing);
  const y = (value: number) => 115 - 105 * (value - min) / (max - min);
  const series = balances.map((value, i) => `${i * 75},${y(value)}`).join(" ");

  function choose(i: number) {
    setIndex(i);
    setAmount(scenarios[i].initial);
  }

  return <section className={s.model} aria-label="Six-month cash flow example">
    <div className={s.modelTop}>
      <h2>What if?</h2>
      <button type="button" onClick={() => choose(0)}><RotateCcw size={15} aria-hidden />Reset</button>
    </div>
    <div role="group" aria-label="Model a decision" className={s.choices}>
      {scenarios.map(({name}, i) => <button key={name} type="button" aria-pressed={i === index} onClick={() => choose(i)}>{name}</button>)}
    </div>
    <div className={s.rangeLabel}><label htmlFor="cash-change">{scenario.label}</label><b>{gbp.format(amount)}</b></div>
    <input id="cash-change" type="range" min="0" max="8000" step="250" value={amount}
      aria-valuetext={gbp.format(amount)} onChange={e => setAmount(e.currentTarget.valueAsNumber)}
      style={{backgroundSize: `${amount / 80}% 5px, 100% 5px`}} />
    <div className={s.output} role="status" aria-atomic="true">
      <span>Cash in six months</span>
      <strong>{gbp.format(closing)}</strong>
      <small>{!difference ? "In line with" : gbp.format(Math.abs(difference)) + (difference < 0 ? " less than" : " more than")} the {gbp.format(baseline)} plan</small>
    </div>
    <svg viewBox="-6 0 462 126" className={s.graph} role="img" aria-label={`Monthly balances from today, ${balances.map(value => gbp.format(value)).join(", ")}`}>
      <defs><linearGradient id="shade" x1="0" x2="0" y1="0" y2="1"><stop stopColor="#c6fa36" stopOpacity=".25"/><stop offset="1" stopColor="#c6fa36" stopOpacity="0"/></linearGradient></defs>
      <path d="M0 15H450M0 65H450M0 115H450" stroke="#ffffff24" />
      <polygon points={`0,115 ${series} 450,115`} fill="url(#shade)" />
      <line x1="0" y1={y(startingCash)} x2="450" y2={y(baseline)} stroke="#c0c6bb" strokeWidth="2" strokeDasharray="5 5" />
      {min < 0 && <line x1="0" x2="450" y1={y(0)} y2={y(0)} stroke="#ffbba1" />}
      <polyline points={series} stroke="#c6fa36" strokeWidth="3.5" fill="none" />
      {balances.map((value, i) => <circle key={i} cx={i * 75} cy={y(value)} r="4" stroke="#c6fa36" strokeWidth="2.5" fill="#111612" />)}
    </svg>
    <div className={s.graphKey}><span>Today</span><span>Original plan</span><span>Month 6</span></div>
    <p className={s.assumptions}>Example with {gbp.format(startingCash)} in the bank and a {gbp.format(monthlySurplus)} monthly surplus before this change.</p>
    <p className={s.question}>{scenario.question}</p>
  </section>;
}
