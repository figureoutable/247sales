import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ToolKeys } from "./ToolWorkspace";
import s from "./Tools.module.css";

export function HomeTools() {
  return <section className={s.home} aria-labelledby="tools-title">
    <div className={s.wrap}>
      <div className={s.homeTitle}>
        <h2 id="tools-title">What could you save?</h2>
        <Link href="/tools">All free tools <ArrowUpRight aria-hidden size={18} /></Link>
      </div>
      <ToolKeys />
    </div>
  </section>;
}
