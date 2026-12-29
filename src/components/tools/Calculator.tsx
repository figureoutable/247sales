"use client";

import Link from "next/link";
import { useRef, useState, type FormEvent } from "react";
import { ArrowDown, ArrowRight, ArrowUpRight, Check, CircleHelp, Mail, Printer, RotateCcw, X } from "lucide-react";
import { calculate, type Answers, type Field, type Result, type Tool } from "@/lib/tools";
import { inputRows, optInText } from "@/lib/tool-inputs";
import { CAL_LINK } from "@/lib/constants";
import { ReportReader } from "./ReportReader";
import s from "./Tools.module.css";

type Props = { hub?: boolean; tool: Tool; mode: "email" | "preview" | "local"; samples: { subject: string; body?: string }[] };
const initialValues = (tool: Tool) => Object.fromEntries(tool.fields.map(f => [f.key, String(f.initial)]));

function numberValue(input: string) {
  const value = input.trim();
  return /^-?(?:(?:\d+|\d{1,3}(?:,\d{3})+)(?:\.\d*)?|\.\d+)$/.test(value)
    ? Number(value.replaceAll(",", "")) : NaN;
}

function Control({ field, value, update }: { field: Field; value: string; update: (next: string) => void }) {
  const [editing, setEditing] = useState(false);
  const [more, setMore] = useState(false);
  const { key, label, help, options, unit } = field;
  if (options) return <fieldset className={s.pick}>
    <legend>{label}</legend>
    <div>{options.map((option, i) => <label key={option}>
      <input type="radio" name={key} value={i} checked={value === String(i)} onChange={() => update(String(i))} />
      <span>{option}</span>
    </label>)}</div>
  </fieldset>;
  const n = numberValue(value);
  const visible = !editing && Number.isFinite(n) && Math.round(n * 100) / 100 === n
    ? n.toLocaleString("en-GB", { maximumFractionDigits: 2 }) : value;
  const invalid = !Number.isFinite(n) || n < field.min || n > field.max ||
    Math.round(n * 100) / 100 !== n || Math.round(n * 100) % Math.round(field.step * 100) !== 0;
  return <div className={s.entry}>
    <div className={s.label}>
      <label htmlFor={key}>{label}</label>
      {help && <button type="button" aria-label={"Help with " + label.toLowerCase()} aria-expanded={more}
        aria-controls={key + "-tip"} onClick={() => setMore(!more)}><CircleHelp size={16} aria-hidden /></button>}
    </div>
    <div className={s.number}>
      {unit === "gbp" && <span aria-hidden>£</span>}
      <input id={key} type="text" inputMode={field.min < 0 ? "text" : "decimal"} value={visible}
        autoComplete="off" maxLength={17} aria-invalid={invalid} aria-describedby={help ? key + "-tip" : undefined}
        aria-label={label + (unit === "gbp" ? " in pounds" : unit === "percent" ? " in percent" : "")}
        onFocus={e => { setEditing(true); e.currentTarget.select(); }} onBlur={() => setEditing(false)}
        onChange={e => update(e.target.value.replace(/^£/, ""))} />
      {(unit === "percent" || unit === "hours") && <span aria-hidden>{unit === "percent" ? "%" : "hrs"}</span>}
    </div>
    {help && <p id={key + "-tip"} hidden={!more}>{help}</p>}
  </div>;
}

function Breakdown({ result }: { result: Result }) {
  const values = result.series?.map(x => x.value) ?? [];
  const min = Math.min(0, ...values);
  const scale = Math.max(0, ...values) - min || 1;
  return <dl className={s.breakdown}>
    {result.metrics.map(({ label, value }, index) => {
      const n = values[index];
      return <div key={label}>
        <dt>{label}</dt>
        {result.series && <dd className={s.bar} aria-hidden="true">
          <i style={{ left: ((Math.min(n, 0) - min) / scale * 100) + "%", width: (Math.abs(n) / scale * 100) + "%",
            background: n < 0 ? "#b14628" : "#20261d" }} />
          {min < 0 && <b style={{ left: (-min / scale * 100) + "%" }} />}
        </dd>}
        <dd>{value}</dd>
      </div>;
    })}
  </dl>;
}

export function Calculator({ tool, mode, samples, hub }: Props) {
  const [values, setValues] = useState<Record<string, string>>(() => initialValues(tool));
  const [opt, setOpt] = useState(false);
  const [delivery, setDelivery] = useState<{ address: string; optedIn: boolean } | null>(null);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "view">("idle");
  const [error, setError] = useState("");
  const dialog = useRef<HTMLDialogElement>(null);
  const address = useRef<HTMLInputElement>(null);
  const report = useRef<HTMLElement>(null);
  const requestId = useRef("");
  const example = tool.fields.every(f => numberValue(values[f.key]) === f.initial);
  const answers: Answers = Object.fromEntries(tool.fields.map(f => [f.key, numberValue(values[f.key])]));
  let result: Result | undefined;
  let issue = "";
  try { result = calculate(tool.slug, answers); }
  catch (e) { issue = e instanceof Error ? e.message : "Please check your entries."; }

  function change(next: Record<string, string>) {
    setValues(next);
    setOpt(false);
    setDelivery(null);
    setError("");
    setStatus("idle");
    requestId.current = "";
  }

  function openForm() {
    dialog.current?.showModal();
    if (mode === "email") {
      address.current?.focus();
      address.current?.select();
    }
  }

  function showReport(sent: boolean) {
    dialog.current?.close();
    setStatus(sent ? "sent" : "view");
    requestAnimationFrame(() => {
      report.current?.focus({ preventScroll: true });
      report.current?.scrollIntoView({ block: "start" });
    });
  }

  async function requestReport(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!result || status === "sending") return;
    if (mode !== "email") return showReport(false);
    const data = new FormData(e.currentTarget);
    const email = String(data.get("email") ?? "").trim();
    setStatus("sending");
    setError("");
    try {
      requestId.current ||= crypto.randomUUID();
      const response = await fetch("/api/tools/report", {
        method: "POST", headers: { "Content-Type": "application/json" }, signal: AbortSignal.timeout(55_000),
        body: JSON.stringify({ requestId: requestId.current, slug: tool.slug, answers, optedIn: opt,
          email, website: data.get("website") }),
      });
      const body = await response.json();
      if (!response.ok || !body.ok) {
        setError(body.error || "We couldn’t send that. You can save a copy below.");
        setStatus("idle");
        return;
      }
      setDelivery({ address: email, optedIn: opt });
      showReport(true);
    } catch {
      setStatus("idle");
      setError("We couldn’t confirm delivery. Check your inbox or save a copy below.");
    }
  }

  return <>
    <div className={s.console} id="calculator">
      <section className={s.panel} aria-labelledby="tool-title">
        <div className={s.panelTitle}>
          <h2 id="tool-title">{hub ? tool.title : tool.slug === "financial-health" ? "Four quick checks" : "Your figures"}</h2>
          <button type="button" onClick={() => {
            address.current?.form?.reset();
            change(initialValues(tool));
          }}><RotateCcw size={15} aria-hidden /> Reset</button>
        </div>
        <p>{tool.slug === "financial-health" ? "Choose the answers that best fit your business." : "Replace the example figures with your own."}</p>
        <div className={s.fields}>
          {tool.fields.map(field => <Control key={field.key} field={field} value={values[field.key]}
            update={next => change({ ...values, [field.key]: next })} />)}
        </div>
        <a href="#result" className={s.jump}>See my result <ArrowDown aria-hidden size={17} /></a>
        <p className={s.context}>{tool.slug === "tax-savings" ? "This is an illustration. Check your rate and which costs qualify before filing." : "Only you can see your entries until you request an email."}</p>
      </section>

      <section className={s.slot} id="result" aria-label="Your result">
        <div className={s.paper}>
          <div className={s.top}><span>figures</span><small>{example ? "Example" : "Your result"}</small></div>
          <div aria-live="polite" aria-atomic="true">
            {result ? <>
              <p className={s.caption}>{result.label}</p>
              <strong className={s.total} data-long={result.value.length > 10}><span>{result.value}</span></strong>
              <p className={s.summary}>{result.summary}</p>
            </> : <p className={s.problem}>{issue}</p>}
          </div>
          {result && <Breakdown result={result} />}
          <button type="button" className={s.primary} disabled={!result || status === "sending"} onClick={() => {
            if (status === "sent" || status === "view") showReport(status === "sent");
            else if (mode === "local") showReport(false);
            else openForm();
          }}>{status === "sent" || status === "view" ? "View my report" : "Get my free report"} <ArrowRight size={21} aria-hidden /></button>
          <a href={CAL_LINK} className={s.secondary}>Talk through my result <ArrowUpRight aria-hidden size={16} /></a>
        </div>
      </section>
    </div>

    <dialog ref={dialog} className={s.dialog} aria-labelledby="report-title"
      onCancel={e => { if (status === "sending") e.preventDefault(); }}>
      <form method="post" onSubmit={requestReport}>
        <button type="button" aria-label="Close" className={s.close} onClick={() => dialog.current?.close()} disabled={status === "sending"}><X /></button>
        <Mail size={33} aria-hidden />
        <h2 id="report-title">Get your free report</h2>
        <p>Get your breakdown, three next steps and three questions to ask your accountant.</p>
        {mode === "preview" && <p className={s.demo}>Preview only. No emails will be sent. Tick the box to preview the follow-ups too.</p>}
        <label htmlFor="address" className={s.emailTitle}>Email address</label>
        <input ref={address} type="email" name="email" required autoComplete="email" readOnly={mode !== "email" || status === "sending"} maxLength={254}
          aria-describedby="delivery-note" onChange={() => { setOpt(false); setError(""); }}
          id="address" defaultValue={mode === "preview" ? "example@example.com" : ""} placeholder="you@company.co.uk" />
        <small id="delivery-note">Check the address carefully. Your report includes the figures you entered.</small>
        <input type="text" hidden aria-hidden name="website" tabIndex={-1} autoComplete="off" />
        <label className={s.consent}>
          <input type="checkbox" checked={opt} disabled={status === "sending"} onChange={e => setOpt(e.target.checked)} />{optInText}
        </label>
        {error && <p className={s.error} role="alert">{error}</p>}
        <button className={s.primary} disabled={status === "sending"}>
          {mode === "preview" ? "Preview my report" : status === "sending" ? "Sending…" : "Email my report"} <ArrowRight size={20} aria-hidden />
        </button>
        {error && <button className={s.secondary} type="button" onClick={() => showReport(false)}>View and save instead</button>}
        <small>Figures uses your entries to prepare your report. Josh gets your email address, the tool you used and your follow-up choice. Your figures stay out of his alert. <Link target="_blank" href="/privacypolicy#free-tools">Privacy policy</Link></small>
      </form>
    </dialog>

    {(status === "sent" || status === "view") && result && <section ref={report} tabIndex={-1} className={s.report} aria-label="Personalised report">
      {status === "sent" && delivery && <p role="status"><Check aria-hidden size={20} />
        <span>Report sent to <strong className="break-all">{delivery.address}</strong>. {delivery.optedIn
          ? "Open the report email and confirm within 48 hours to get both follow-ups."
          : "Check your inbox or junk folder."}</span>
      </p>}
      <div className={s.actions}>
        <button onClick={() => window.print()}><Printer size={18} aria-hidden /> Print or save PDF</button>
        {mode === "email" && <button type="button" onClick={openForm}><Mail size={18} aria-hidden />
          {status === "sent" ? "Use another email" : "Email my report"}
        </button>}
        <a href={CAL_LINK}>Book a call <ArrowUpRight size={18} aria-hidden /></a>
      </div>
      <ReportReader tool={tool} result={result} fields={inputRows(tool, answers)} />
      {mode === "preview" && opt && samples.map(({ subject, body }, i) => <details className={s.sample} key={subject}>
        <summary>Preview follow-up {i + 1} · Around day {i ? 7 : 2}</summary><h3>{subject}</h3><p>{body}</p>
      </details>)}
    </section>}
  </>;
}
