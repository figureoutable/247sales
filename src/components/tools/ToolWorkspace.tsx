import Link from "next/link";
import { ArrowUpRight, Clock3, HeartPulse, ChartNoAxesCombined, Percent, Scale } from "lucide-react";
import { getTool, tools, type ToolSlug } from "@/lib/tools";
import { leadConfig } from "@/lib/lead-service";
import { followupEmail } from "@/lib/lead-emails";
import { CAL_LINK } from "@/lib/constants";
import { Calculator } from "./Calculator";
import s from "./Tools.module.css";

const icons = { "tax-savings": Percent, "financial-health": HeartPulse, "accountant-fees": Scale,
  "cash-flow": ChartNoAxesCombined, "bookkeeping-time": Clock3 };

export function ToolKeys({ current }: { current?: ToolSlug }) {
  return <nav aria-label="Business tools" className={s.keys}>
    {tools.map(tool => {
      const Icon = icons[tool.slug];
      return <Link key={tool.slug} href={"/tools/" + tool.slug} className={s.key}
        aria-current={current === tool.slug ? "true" : undefined}>
        <Icon size={27} strokeWidth={1.85} aria-hidden />{tool.short}
      </Link>;
    })}
  </nav>;
}

export function ToolWorkspace({ slug, hub }: { slug: ToolSlug; hub?: boolean }) {
  const tool = getTool(slug)!;
  const mode = leadConfig()?.enabled ? "email" : process.env.VERCEL_ENV === "production" ? "local" : "preview";
  const samples = mode === "preview" ? ([1, 2] as const).map(stage => {
    const { subject, text } = followupEmail(tool, stage, "https://tryfigures.com");
    return { subject, body: text.split("\n\n").slice(2, 4).join("\n\n") };
  }) : [];

  return <div className={s.canvas}>
    <div className={s.wrap}>
      <div className={s.intro}>
        <h1>{hub ? <>Free business <span>tools.</span></> : tool.title}</h1>
        <p>{hub ? "Pick a tool, try your numbers and get a personalised action plan." : tool.description}</p>
      </div>
      <ToolKeys current={slug} />
      <Calculator key={slug} hub={hub} tool={tool} mode={mode} samples={samples} />
      <div className={s.after}>
        <div>
          <h2>Want to talk it through?</h2>
          <p>Bring your report to a free discovery call with Josh.</p>
        </div>
        <a href={CAL_LINK} className={s.book}>Book a call <ArrowUpRight aria-hidden size={19} /></a>
      </div>
      <div className={s.notes}>
        <section><h2>How this works</h2><p>{tool.note}</p>
          <Link href={tool.servicePath}>Explore {tool.service.toLowerCase()} <ArrowUpRight aria-hidden size={16} /></Link>
        </section>
        <section><h2>What’s in the report?</h2>
          <p>Your calculation, the figures behind it, three actions you can take and three questions for your accountant. Your entries stay in your browser until you request an email.</p>
          <Link href="/privacypolicy#free-tools">How we use your data <ArrowUpRight aria-hidden size={16} /></Link>
        </section>
      </div>
      <section className={s.moreTools}>
        <h2>More free tools and guides</h2>
        <div className={s.directory}>
          {[
            ["/home-expense-calculator", "Working from home calculator"],
            ["/tax-deductible-expenses", "Business expense finder"],
            ["/mtdincometax", "Making Tax Digital checker"],
            ["/checklists", "Accounting checklists"],
            ["/finance-dashboard", "Interactive finance dashboards"],
            ["/fractionalcfo", "Fractional CFO cash flow demo"],
          ].map(([path, label]) => <Link href={path} key={path}>{label}<ArrowUpRight size={31} aria-hidden /></Link>)}
        </div>
      </section>
    </div>
  </div>;
}
