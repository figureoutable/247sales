import type { Metadata } from "next";
import { FinanceDemoCarousel } from "@/components/finance-demo/FinanceDemoCarousel";
import { BookButton, EnquiryStrip } from "@/components/landing/LeadSections";
import { CAL_LINK } from "@/lib/constants";
import s from "./Dashboard.module.css";

export const metadata: Metadata = {
  title: "Custom Finance Dashboards for Small Businesses",
  alternates: { canonical: "/finance-dashboard" },
  description:
    "Try three interactive dashboards with example figures. Explore monthly revenue, costs and cash flow, then discuss a custom dashboard for your business.",
};

export default function FinanceDashboardPage() {
  return (
    <div className={s.page}>
      <div className={s.wrap}>
        <div className={s.intro}>
          <div>
            <h1>Custom finance <mark>dashboards.</mark></h1>
            <p>Choose a business and change the month to see how sales, costs and cash move together.</p>
          </div>
          <BookButton href={CAL_LINK} />
        </div>
        <FinanceDemoCarousel />
      </div>
      <EnquiryStrip
        title="What would you like to track?"
        body="Bring one decision you’re weighing up. Josh will help you choose the numbers to put on your own dashboard."
      />
    </div>
  );
}
