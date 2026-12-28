"use client";

import { Activity, useState } from "react";
import { BriefcaseBusiness, ChevronLeft, ChevronRight, Monitor, Scissors } from "lucide-react";
import s from "./FinanceDemoCarousel.module.css";
import { barbershopDemoBundle, recruitmentDemoBundle, saasDemoBundle } from "@/data/demo-bundles";
import { BarbershopLogo, RecruitmentLogo, RecruitmentMark } from "./DemoBrandLogos";
import { FinanceDemoDashboard, type FinanceDemoUiLabels } from "./FinanceDemoDashboard";
import { GloxLogo, GloxMark } from "./GloxLogo";

const SLIDES = [
  {
    id: "saas",
    label: "Software",
    measure: "Recurring revenue",
    icon: Monitor,
    bundle: saasDemoBundle,
    logo: <GloxLogo size="md" />,
    ui: {
      companyName: "Glox.AI",
      metricsTabLabel: "SaaS Metrics",
      recurringTitle: "MRR",
      profitCardSub: "Gross profit",
      headcountUk: 2,
      headcountContractors: 3,
      contractorLocations: ["India (1)", "Philippines (1)", "Bulgaria (1)"],
      brandAccentHex: "#ea580c",
      sidebarCollapsible: true,
      sidebarCollapsedMark: <GloxMark size={28} />,
      showInvestorPortal: true,
    } satisfies FinanceDemoUiLabels,
  },
  {
    id: "barbershop",
    label: "Barbershop",
    measure: "Sales per chair",
    icon: Scissors,
    bundle: barbershopDemoBundle,
    logo: <BarbershopLogo size="md" />,
    ui: {
      companyName: "Istanbul Barbers",
      metricsTabLabel: "Shop Metrics",
      recurringTitle: "Monthly revenue",
      profitCardSub: "Gross profit after direct costs",
      headcountUk: 6,
      headcountContractors: 0,
      contractorLocations: [],
      overviewOnly: true,
      brandAccentHex: "#dc2626",
    } satisfies FinanceDemoUiLabels,
  },
  {
    id: "recruitment",
    label: "Recruitment",
    measure: "Placement fees",
    icon: BriefcaseBusiness,
    bundle: recruitmentDemoBundle,
    logo: <RecruitmentLogo size="md" />,
    ui: {
      companyName: "NorthStar Talent",
      metricsTabLabel: "Agency Metrics",
      recurringTitle: "Monthly fee income",
      profitCardSub: "After staff & commission costs",
      headcountUk: 3,
      headcountContractors: 2,
      contractorLocations: ["Poland (1)", "South Africa (1)"],
      sidebarCollapsible: true,
      sidebarCollapsedMark: <RecruitmentMark size={28} />,
      brandAccentHex: "#2563eb",
    } satisfies FinanceDemoUiLabels,
  },
] as const;

export function FinanceDemoCarousel() {
  const [index, setIndex] = useState(0);
  const active = SLIDES[index];

  function step(delta: number) {
    setIndex(current => (current + delta + SLIDES.length) % SLIDES.length);
  }

  return (
    <section aria-label="Example dashboards">
      <div className={s.controls}>
        <div className={s.keys} role="group" aria-label="Choose a demo company">
          {SLIDES.map(({ id, label, icon: Icon, measure }, i) => (
            <button key={id} type="button" className={s.key} aria-pressed={i === index}
              aria-controls="demo-dashboard" onClick={() => setIndex(i)}>
              <Icon size={24} strokeWidth={1.8} aria-hidden />
              <span>{label}<small>{measure}</small></span>
            </button>
          ))}
        </div>
        <div className={s.arrows}>
          <button type="button" aria-label="Previous demo company" onClick={() => step(-1)}>
            <ChevronLeft size={21} aria-hidden />
          </button>
          <button type="button" aria-label="Next demo company" onClick={() => step(1)}>
            <ChevronRight size={21} aria-hidden />
          </button>
        </div>
      </div>

      <div className={s.frame} id="demo-dashboard">
        <div className={s.caption}>
          <span role="status" aria-atomic="true">{active.ui.companyName}</span>
          <span>Example figures</span>
        </div>
        <div className={s.dashboard}>
          {SLIDES.map(({ id, bundle, logo, ui }, i) => (
            <Activity key={id} mode={i === index ? "visible" : "hidden"}>
              <FinanceDemoDashboard bundle={bundle} logo={logo} ui={ui} />
            </Activity>
          ))}
        </div>
      </div>
    </section>
  );
}
