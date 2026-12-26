"use client";

import { useSyncExternalStore } from "react";
import { discoveryHref, subscribeConsent } from "@/components/SeoAttribution";
import { CAL_LINK } from "@/lib/constants";

const browserLink = () => discoveryHref(CAL_LINK);

export function BookingFrame({ className }: { className: string }) {
  // Select one URL after hydration so the calendar isn't initially loaded twice.
  const src = useSyncExternalStore(subscribeConsent, browserLink, () => null);
  const frame = (url: string) => (
    <iframe
      src={url}
      title="Book a discovery call with Figures"
      className={className}
      style={{ border: 0 }}
    />
  );
  if (src) return frame(src);
  return (
    <div className={className}>
      <noscript>{frame(CAL_LINK)}</noscript>
    </div>
  );
}

export function CalEmbed({ className }: { className?: string }) {
  return (
    <div className={className}>
      <BookingFrame className="h-[700px] w-full rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-zinc-800" />
    </div>
  );
}
