"use client";

import { useRef, useState } from "react";
import { Play, X } from "lucide-react";
import { flushSync } from "react-dom";
import s from "./Landing.module.css";

// Only contact YouTube if the visitor asks to play the existing service video.
export function LeadFilm({ cfo = false }: {cfo?: boolean}) {
  const [active, setActive] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);
  const name = cfo ? "How our fractional CFO service works" : "How we handle your accounts and tax";
  const video = cfo ? "IMINKKOOWgE" : "h86AWtWx15o";
  function switchFilm(next: boolean) {
    flushSync(() => setActive(next));
    (next ? frame.current : button.current)?.focus({preventScroll: true});
  }

  return <div className={s.player} onKeyDown={event => {
    if (event.key === "Escape" && active) switchFilm(false);
  }}>
    {active ? <>
      <iframe ref={frame} title={name} className={s.frame}
        src={`https://www.youtube-nocookie.com/embed/${video}?autoplay=1&playsinline=1&rel=0`}
        allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowFullScreen />
      <button type="button" aria-label="Close video" className={s.close} onClick={() => switchFilm(false)}><X size={19}/></button>
    </> :
      <button type="button" className={s.play} ref={button} aria-label={`Watch – ${name}`} onClick={() => switchFilm(true)}>
        <span className={s.filmBrand}>figures</span>
        <span className={s.filmTitle}>{cfo ? <>What does a<br/>CFO do?</> : <>Accounts<br/>&amp; tax</>}</span>
        <span className={s.filmAction}><Play size={16} fill="currentColor" aria-hidden /> Watch the video</span>
        <span className={s.bigKey} aria-hidden><Play fill="currentColor" strokeWidth={1.2}/></span>
      </button>}
  </div>;
}
