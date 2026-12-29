"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { ArrowDown, ArrowUpRight, CalendarDays, ChevronDown, Minus, Plus, Printer, RotateCcw, Trash2 } from "lucide-react";
import { CAL_LINK } from "@/lib/constants";
import { homeExpenses, initialExpenses, type Expense } from "@/lib/home-expenses";
import tools from "./tools/Tools.module.css";
import s from "./HomeExpenseCalculator.module.css";

const pounds = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" });
const money = (pence: number | null) => pence === null ? "—" : pounds.format(pence / 100);

export function HomeExpenseCalculator() {
  const [bedrooms, setBedrooms] = useState(3);
  const [expenses, setExpenses] = useState(initialExpenses);
  const nextId = useRef(initialExpenses.length);
  const result = homeExpenses(bedrooms, expenses);
  const { rooms, valid, share, monthly, annual } = result;
  const total = money(share);
  const invalidAmount = result.rows.some(row => row.annual === null);
  const canPrint = valid && !!annual;

  function update(id: number, patch: Partial<Omit<Expense, "id">>) {
    setExpenses(current => current.map(row => row.id === id ? { ...row, ...patch } : row));
  }

  function blankExpense(): Expense {
    return { id: nextId.current++, name: "", amount: "", period: "monthly" };
  }

  function focusName(id: number) {
    requestAnimationFrame(() => document.getElementById("expense-name-" + id)?.focus());
  }

  function addExpense() {
    const row = blankExpense();
    setExpenses([...expenses, row]);
    focusName(row.id);
  }

  function removeExpense(index: number) {
    const next = expenses.filter((_, i) => i !== index);
    if (!next.length) next.push(blankExpense());
    setExpenses(next);
    focusName(next[Math.min(index, next.length - 1)].id);
  }

  function reset() {
    setBedrooms(3);
    setExpenses(initialExpenses);
  }

  return (
    <div className={tools.canvas + " " + s.calculator}>
      <div className={tools.wrap + " " + s.wrap}>
        <div className={tools.intro}>
          <h1>Working from home <span>tax calculator.</span></h1>
          <p>Enter your household bills to see how much one room costs you each year.</p>
        </div>

        <div className={tools.console + " " + s.console}>
          <section className={tools.panel} aria-labelledby="home-heading">
            <div className={tools.panelTitle}>
              <h2 id="home-heading">Your home</h2>
              <button type="button" onClick={reset}><RotateCcw size={16} aria-hidden /> Reset</button>
            </div>
            <div className={s.bedrooms}>
              <div>
                <h3>Bedrooms</h3>
                <p>We add one kitchen and one living room.</p>
              </div>
              <div className={s.counter}>
                <button type="button" aria-label="Remove one bedroom" disabled={bedrooms <= 1}
                  onClick={() => setBedrooms(bedrooms - 1)}><Minus size={18} aria-hidden /></button>
                <span aria-live="polite">{bedrooms}<span className="sr-only"> bedrooms</span></span>
                <button type="button" aria-label="Add one bedroom"
                  onClick={() => setBedrooms(bedrooms + 1)}><Plus size={18} aria-hidden /></button>
              </div>
            </div>
            <div className={s.expenseHeading}>
              <h3>Household bills</h3>
              <a href="#home-result" className={tools.jump}>See total <ArrowDown size={15} aria-hidden /></a>
            </div>
            <div className={s.fields}>
              {result.rows.map((expense, index) => {
                const name = expense.name.trim() || "expense " + (index + 1);
                const error = expense.annual === null;
                return (
                  <div key={expense.id} className={s.row}>
                    <input className={s.name} type="text" autoComplete="off"
                      id={"expense-name-" + expense.id}
                      aria-label={"Expense name " + (index + 1)}
                      placeholder="Expense name" value={expense.name}
                      onChange={event => update(expense.id, { name: event.target.value })} />
                    <div className={tools.number + " " + s.amount}>
                      <span aria-hidden>£</span>
                      <input type="text" inputMode="decimal" autoComplete="off" placeholder="0.00"
                        id={"expense-amount-" + expense.id}
                        aria-label={"Amount for " + name + " in pounds"}
                        aria-invalid={error}
                        aria-describedby={error ? "amount-error-" + expense.id : undefined}
                        value={expense.amount} onChange={event => update(expense.id, { amount: event.target.value })} />
                    </div>
                    <div className={s.frequency}>
                      <select aria-label={"Period for " + name} value={expense.period}
                        onChange={event => update(expense.id, { period: event.target.value === "annual" ? "annual" : "monthly" })}>
                        <option value="monthly">Monthly</option>
                        <option value="annual">Annual</option>
                      </select>
                      <ChevronDown size={16} aria-hidden />
                    </div>
                    <button className={s.remove} type="button" aria-label={"Remove " + name}
                      onClick={() => removeExpense(index)}><Trash2 size={17} aria-hidden /></button>
                    {error && <p className={s.error} id={"amount-error-" + expense.id}>
                      Enter a positive amount or zero, such as £65.50.
                    </p>}
                  </div>
                );
              })}
            </div>
            <button className={s.add} type="button" onClick={addExpense}>
              <Plus size={18} aria-hidden /> Add expense
            </button>
            <p className={tools.context}>Your figures stay in this browser. Leave any bills that don’t apply blank.</p>
          </section>

          <section className={tools.slot + " " + s.receipt} id="home-result" aria-labelledby="home-total" tabIndex={-1}>
            <div className={tools.paper}>
              <div className={tools.top}>
                <span>figures</span><small>Home office</small>
              </div>
              <h2 id="home-total" className={tools.caption}>Annual cost of one room</h2>
              <div role="status" aria-atomic="true">
                <div className={tools.total} data-long={total.length > 10}><span>{total}</span></div>
                <p className={tools.summary}>
                  {valid ? <>That’s <strong>{money(monthly)}</strong> a month for 1 of {rooms} rooms.</>
                    : invalidAmount ? "Check the highlighted amounts to see your total." : "Check the size of your bills."}
                </p>
              </div>

              <dl className={tools.breakdown + " " + s.details}>
                <div className={s.columns}><dt>Expense</dt><dd>Annual share</dd></div>
                {result.rows.map((row, index) => (
                  <div key={row.id}>
                    <dt>{row.name.trim() || "Expense " + (index + 1)}</dt>
                    <dd>{row.amount.trim() ? money(row.share) : "—"}</dd>
                  </div>
                ))}
              </dl>
              <p className={s.math}>{money(annual)} in yearly bills ÷ {rooms} rooms</p>
              <p className={s.caution}>
                This is an estimate of costs. The amount you can claim depends on your circumstances and how you use the room.
              </p>
              <a className={tools.primary + " " + s.booking} href={CAL_LINK} target="_blank" rel="noopener noreferrer">
                <CalendarDays size={19} aria-hidden /> Book a free call
              </a>
              <button disabled={!canPrint} type="button" className={tools.secondary} onClick={() => window.print()}>
                <Printer size={16} aria-hidden /> Print or save as PDF
              </button>
            </div>
          </section>
        </div>

        <div className={tools.notes + " " + s.notes}>
          <section>
            <h2>How we split the bills</h2>
            <p>We multiply each monthly bill by 12, add the annual bills and divide the total equally between your bedrooms, kitchen and living room. We round the final figure to the nearest penny.</p>
            <Link href="/tools/tax-savings">Estimate your tax savings <ArrowUpRight size={17} aria-hidden /></Link>
          </section>
          <section>
            <h2>What can you claim?</h2>
            <p>Tell Josh how often you work from home, which bills you pay and whether you also use the room for personal activities. Bring your breakdown to the call and we’ll talk through your options.</p>
            <Link href="/tax-deductible-expenses">Explore business expenses <ArrowUpRight size={17} aria-hidden /></Link>
          </section>
        </div>
      </div>
    </div>
  );
}
