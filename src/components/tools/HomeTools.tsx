import Link from "next/link";
import { ArrowUpRight, Calculator, Download, ListChecks } from "lucide-react";
import { CHECKLISTS } from "@/data/checklists";
import { BlogPreview } from "@/components/BlogPreview";
import { tools } from "@/lib/tools";
import s from "./HomeTools.module.css";

export function HomeTools() {
  return (
    <section className={s.resources} aria-labelledby="tools-title">
      <h2 id="tools-title">Free tools &amp; guides</h2>
      <div className={s.columns}>
        <div>
          <h3><Calculator aria-hidden />Calculators</h3>
          <ul>
            <li><Link href="/home-expense-calculator">Working from home <ArrowUpRight aria-hidden /></Link></li>
            {tools.map(tool =>
              <li key={tool.slug}>
                <Link href={`/tools/${tool.slug}`}>{tool.short} <ArrowUpRight aria-hidden /></Link>
              </li>
            )}
          </ul>
          <Link href="/tools">All free tools <ArrowUpRight aria-hidden /></Link>
        </div>
        <div>
          <h3><ListChecks aria-hidden />Checklists</h3>
          <ul>
            {CHECKLISTS.map(item =>
              <li key={item.id}>
                <a href={item.pdfHref} download>{item.title} <span className="sr-only">Download PDF</span><Download aria-hidden /></a>
              </li>
            )}
          </ul>
          <Link href="/checklists">All checklists <ArrowUpRight aria-hidden /></Link>
        </div>
        <BlogPreview />
      </div>
    </section>
  );
}
