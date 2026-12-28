import Link from "next/link";
import Image from "next/image";
import { ArrowUpRight } from "lucide-react";
import { FAQ } from "./FAQ";
import s from "./AboutTeaser.module.css";

export function AboutTeaser() {
  return (
    <section id="about" className={s.wrap} aria-labelledby="meet-title">
      <div className={s.bio}>
        <div className={s.portrait}>
          <Image src="/intro/josh.png" width={500} height={500} alt="Josh Lee" unoptimized />
        </div>
        <h2 id="meet-title">Meet Josh</h2>
        <p>Josh is a chartered accountant. He co-founded Figures in 2022 after working at EY, Barclays and Crown Agents Bank.</p>
        <p>Ask him what you can take home this month, what to leave for tax or when you can afford to hire.</p>
        <Link href="/about">More about Josh <ArrowUpRight size={19} aria-hidden /></Link>
      </div>
      <FAQ />
    </section>
  );
}
