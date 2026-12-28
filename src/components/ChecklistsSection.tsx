import Image from "next/image";
import { Download } from "lucide-react";
import { CHECKLISTS } from "@/data/checklists";
import s from "./landing/Landing.module.css";

export function ChecklistsSection({ className, heading: Heading = "h2" }: { className?: string; heading?: "h1" | "h2" }) {
  return (
    <section className={`${s.page} ${className ?? ""}`} aria-labelledby="checklists-heading">
      <Heading id="checklists-heading">Free accounting <mark>checklists.</mark></Heading>
      <p className={s.subtitle}>Choose your next task. Download the PDF and tick off each document as you go.</p>
      <div className={s.docs}>
        {CHECKLISTS.map(item => (
          <a key={item.id} href={item.pdfHref} download>
            <span className={s.sheet}>
              <Image src={item.previewSrc} alt="" fill sizes="(min-width:900px) 30vw, (min-width:560px) 28vw, 85vw" />
            </span>
            <h3>{item.title}</h3>
            <p>{item.subtitle}</p>
            <strong><Download size={18} aria-hidden />Download PDF</strong>
          </a>
        ))}
      </div>
    </section>
  );
}
