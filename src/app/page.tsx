import { Hero } from "@/components/Hero";
import { LeadDiscovery } from "@/components/landing/LeadDiscovery";
import { Testimonials } from "@/components/Testimonials";
import { CustomFinancialDashboardsTeaser } from "@/components/CustomFinancialDashboardsTeaser";
import { AboutTeaser } from "@/components/AboutTeaser";
import { HomeTools } from "@/components/tools/HomeTools";
import { Booking } from "@/components/landing/LeadSections";
import { OrganizationJsonLd } from "@/components/OrganizationJsonLd";
import landing from "@/components/landing/Landing.module.css";

export const metadata = { alternates: { canonical: "/" } };

export default function Home() {
  return (
    <>
      <OrganizationJsonLd />
      <Hero />
      <LeadDiscovery homepage />
      <Testimonials />
      <AboutTeaser />
      <CustomFinancialDashboardsTeaser />
      <HomeTools />
      <div className={landing.page}>
        <Booking prompt="Tell Josh what you’d like to change. We’ll talk through your options and what it would cost." />
      </div>
    </>
  );
}
