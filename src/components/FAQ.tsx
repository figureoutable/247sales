import { Plus } from "lucide-react";
import { FAQ_ITEMS } from "@/lib/constants";
import s from "./AboutTeaser.module.css";

export function FAQ() {
  return (
    <div className={s.faq} id="faq">
      <h2>Before you book</h2>
      {FAQ_ITEMS.map(item =>
        <details name="figures-faq" key={item.q}>
          <summary>{item.q}<Plus aria-hidden size={22} strokeWidth={1.8} /></summary>
          <p>{item.a}</p>
        </details>
      )}
    </div>
  );
}
