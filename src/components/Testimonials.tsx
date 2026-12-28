"use client";

import Image from "next/image";
import { ChevronLeft, ChevronRight, CircleCheck } from "lucide-react";
import { useRef } from "react";
import { TESTIMONIALS } from "@/lib/constants";
import s from "./landing/Reviews.module.css";

export function Testimonials({ compact = false }: { compact?: boolean }) {
  const track = useRef<HTMLDivElement>(null);
  function move(direction: number) {
    const el = track.current;
    if (!el || el.children.length < 2) return;
    const stride = el.children[1].getBoundingClientRect().left - el.children[0].getBoundingClientRect().left;
    const end = el.scrollWidth - el.clientWidth;
    const next = Math.round(el.scrollLeft / stride) * stride + direction * stride;
    el.scrollTo({
      left: next > end + 2 ? 0 : next < -2 ? end : next,
      behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "instant" : "smooth",
    });
  }
  return <section className={`${s.band} ${compact ? s.compact : ""}`} aria-label="Client testimonials">
    <div className={s.wrap}>
      <div className={s.title}>
        <h2>What our clients say</h2>
        <div className={s.controls}>
          <button type="button" aria-label="Previous testimonials" onClick={() => move(-1)}><ChevronLeft aria-hidden /></button>
          <button type="button" aria-label="Next testimonials" onClick={() => move(1)}><ChevronRight aria-hidden /></button>
        </div>
      </div>
      <div className={s.track} ref={track}>
        {TESTIMONIALS.map(t => <blockquote key={t.name} className={s.review}>
          <p>“{t.quote}”</p>
          <footer>
            {t.image && <Image src={t.image} alt="" width={60} height={60} />}
            <cite><b>{t.name}</b>{t.role}</cite>
            <span className={s.verified}><CircleCheck size={17} aria-hidden />Verified</span>
          </footer>
        </blockquote>)}
      </div>
    </div>
  </section>;
}
