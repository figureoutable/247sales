"use client";

import { useEffect } from "react";
import { landingTag, tagBookingLink } from "@/lib/booking-source.mjs";

type ConsentWindow = Window & {
  CookieScript?: { instance?: { currentState: () => { action: string; categories: string[] } } };
};

export function subscribeConsent(notify: () => void) {
  const events = ["CookieScriptLoaded", "CookieScriptAccept", "CookieScriptAcceptAll", "CookieScriptReject"];
  events.forEach((event) => window.addEventListener(event, notify));
  return () => events.forEach((event) => window.removeEventListener(event, notify));
}

// A single document only. No cookies, user IDs, local storage or cross-visit joins.
let entry: string | null | undefined;
function entryTag() {
  try {
    const state = (window as ConsentWindow).CookieScript?.instance?.currentState();
    if (state?.action !== "accept" || !state.categories.includes("performance")) return null;
    if (entry === undefined) {
      // Preserve the original URL on client-side navigation. If consent arrives
      // after leaving an article, its canonical can no longer be verified.
      const initial = performance.getEntriesByType("navigation")[0]?.name ?? location.href;
      const canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
      entry = landingTag(
        new URL(initial),
        document.referrer,
        canonical ? new URL(canonical.href).pathname : "",
      );
    }
    return entry;
  } catch {
    return null;
  }
}

export function discoveryHref(href: string) {
  return tagBookingLink(href, entryTag());
}

export function SeoAttribution() {
  useEffect(() => {
    entryTag();
    const unsubscribe = subscribeConsent(entryTag);
    function onOpen(event: MouseEvent) {
      if (!(event.target instanceof Element)) return;
      const link = event.target.closest<HTMLAnchorElement>(
        'a[href^="https://cal.com/figures/discoverycall"]',
      );
      if (!link) return;
      const original = link.href;
      const tagged = discoveryHref(original);
      if (original === tagged) return;
      link.href = tagged;
      setTimeout(() => {
        if (link.href === tagged) link.href = original;
      }, 0);
    }
    document.addEventListener("click", onOpen, true);
    document.addEventListener("auxclick", onOpen, true);
    return () => {
      unsubscribe();
      document.removeEventListener("click", onOpen, true);
      document.removeEventListener("auxclick", onOpen, true);
    };
  }, []);
  return null;
}
