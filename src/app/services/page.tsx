import type { Metadata } from "next";
import Link from "next/link";
import { ServiceFinder } from "@/components/locations/EnquiryFinder";
import { CallBanner, EnquiryHero } from "@/components/locations/EnquiryUI";
import s from "@/components/locations/Enquiry.module.css";
import {
  Briefcase,
  LayoutDashboard,
  ArrowUpRight,
  Plus,
  Droplets,
  Presentation,
  CalendarRange,
  ShieldCheck,
  Users,
  BookOpen,
  Receipt,
  type LucideIcon,
} from "lucide-react";
import { SERVICES } from "@/lib/constants";

const ICON_MAP: Record<string, LucideIcon> = {
  briefcase: Briefcase,
  "layout-dashboard": LayoutDashboard,
  droplets: Droplets,
  presentation: Presentation,
  "calendar-range": CalendarRange,
  "shield-check": ShieldCheck,
  users: Users,
  "book-open": BookOpen,
  receipt: Receipt,
};

export const metadata: Metadata = {
  title: "Accounting & Tax Services for Small Businesses",
  alternates: { canonical: "/services" },
  description:
    "Fractional CFO, management reporting, FP&A, cash flow, board reporting, budgeting, statutory accounts, payroll, bookkeeping. Finance and accounting for UK businesses.",
};

export default function ServicesPage() {
  return (
    <div className={s.page}>
      <EnquiryHero
        eyebrow="Accounting services for UK businesses"
        title={<>How can we <span>help?</span></>}
        intro="Get day-to-day support with your books, payroll and tax, or work with a fractional CFO to plan your next move."
        secondary={{ path: "/tools", label: "Try our free calculators" }}
      >
        <ServiceFinder />
      </EnquiryHero>
      <div className={s.band}>
        <section className={s.section}>
          <h2>Our services</h2>
          <div className={s.catalogue}>
            {SERVICES.map((service) => {
              const Icon = ICON_MAP[service.icon] ?? Briefcase;
              return (
                <article key={service.id} id={service.id}>
                  <Icon size={31} strokeWidth={1.65} aria-hidden />
                  <h3>
                    <Link href={`/services/${service.id}`}>{service.title}<ArrowUpRight size={22} aria-hidden /></Link>
                  </h3>
                  <p>{service.description}</p>
                  <details>
                    <summary>Is this right for me?<Plus aria-hidden /></summary>
                    <p>{service.whoFor}</p>
                    <p>{service.detail}</p>
                    <Link href={`/services/${service.id}`} className={s.textLink}>View {service.title}</Link>
                  </details>
                </article>
              );
            })}
          </div>
        </section>
      </div>
      <CallBanner />
    </div>
  );
}
