"use client";

import Image from "next/image";
import { CalendarDays, X } from "lucide-react";
import { useRef, useState } from "react";
import { flushSync } from "react-dom";
import { CAL_LINK } from "@/lib/constants";
import { ChecklistsSection } from "@/components/ChecklistsSection";
import styles from "./Hero.module.css";

export function IntroFilm() {
  const [open, setOpen] = useState(false);
  const [failed, setFailed] = useState(false);
  const poster = useRef<HTMLButtonElement>(null);
  const player = useRef<HTMLVideoElement>(null);

  function play() {
    // Mount on demand and call play during the same user gesture, including on iOS.
    flushSync(() => setOpen(true));
    const video = player.current;
    if (!video) return;
    video.focus({ preventScroll: true });
    void video.play().catch(() => {
      // Native controls remain available if the browser requires another gesture.
      if (player.current === video && video.error) setFailed(true);
    });
  }

  function close() {
    player.current?.pause();
    flushSync(() => {
      setOpen(false);
      setFailed(false);
    });
    poster.current?.focus({ preventScroll: true });
  }

  return (
    <div
      className={styles.film}
      onKeyDown={(event) => {
        if (open && event.key === "Escape" && !document.fullscreenElement) close();
      }}
    >
      {open ? (
        <>
          <video
            ref={player}
            className={styles.player}
            src="/intro/figures-intro.mp4"
            width={1280}
            height={826}
            controls
            playsInline
            preload="none"
            tabIndex={0}
            aria-label="Josh introduces Figures"
            onError={() => setFailed(true)}
            onEnded={close}
          >
            <track kind="captions" src="/intro/figures-intro.vtt" srcLang="en" label="English" />
          </video>
          {failed && (
            <p role="alert" className={styles.failed}>
              We couldn’t load the video. Close the player and try again.
            </p>
          )}
          <button type="button" onClick={close} className={styles.close} aria-label="Close video">
            <X aria-hidden size={21} />
          </button>
        </>
      ) : (
        <button
          type="button"
          ref={poster}
          onClick={play}
          className={styles.poster}
          aria-label="Watch Josh introduce Figures in 49 seconds"
        >
          <Image src="/intro/why-figures.webp" alt="" width={1561} height={1007} priority unoptimized />
          <span className={styles.presenter} aria-hidden="true">
            <Image src="/intro/josh.png" alt="" width={500} height={500} loading="eager" unoptimized />
          </span>
        </button>
      )}
    </div>
  );
}

export function Hero() {
  return (
    <>
      <section className={styles.hero} aria-labelledby="hero-title">
        <div className={styles.copy}>
          <p className={styles.location}>Chartered accountants in Surrey &amp; South West London</p>
          <h1 id="hero-title">
            <span>Oddly Satisfying</span>{" "}
            <span>
              Accounting
              <Image
                src="/intro/plus.webp"
                alt=""
                className={styles.mark}
                width={1254}
                height={1254}
                loading="eager"
                unoptimized
              />
            </span>
          </h1>
          <p className={styles.promise}>
            We handle your bookkeeping, payroll and tax. As a client, you’ll get a reply within{" "}
            <strong>48 hours</strong> or you get £50 off your next bill.
          </p>
          <div className={styles.actions}>
            <a className={styles.book} href={CAL_LINK} target="_blank" rel="noopener noreferrer">
              <CalendarDays aria-hidden size={20} strokeWidth={1.65} />
              Book a free call
            </a>
            <a href="#services" className={styles.help}>See how we help</a>
          </div>
        </div>
        <IntroFilm />
      </section>
      <div className="px-4 pb-16 sm:px-6 sm:pb-20 lg:px-8 lg:pb-24">
        <ChecklistsSection className="mx-auto max-w-6xl" />
      </div>
    </>
  );
}
