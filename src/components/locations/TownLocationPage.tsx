import Link from "next/link";
import { ArrowUpRight, ChevronRight } from "lucide-react";
import { LOCATIONS_PATH, type TownEntry } from "@/data/locations";
import { LocalBusinessJsonLd } from "./LocalBusinessJsonLd";
import { AreasWeServeCrossLinks, regions } from "./AreasWeServeCrossLinks";
import { CallBanner, EnquiryHero, Questions, ServiceLinks } from "./EnquiryUI";
import { ServiceFinder } from "./EnquiryFinder";
import s from "./Enquiry.module.css";

export function TownLocationPage({ town }: { town: TownEntry }) {
  const region = regions[town.region];
  return (
    <div className={s.page}>
      <LocalBusinessJsonLd areaServed={town.displayName} />
      <EnquiryHero
        eyebrow={(
          <nav aria-label="Breadcrumb">
            <Link href={LOCATIONS_PATH}>Areas we serve</Link><ChevronRight size={16} aria-hidden />
            <Link href={region.path}>{region.name}</Link>
          </nav>
        )}
        title={<>{town.h1.slice(0, -town.displayName.length)}<span>{town.displayName}</span></>}
        intro={town.hubBlurb}
        secondary={{ path: "#location-services-heading", label: "Explore our services" }}
      >
        <ServiceFinder />
      </EnquiryHero>
      <div className={s.band}>
        <ServiceLinks area={town.displayName} />
      </div>
      <section className={s.row} id="why-figures-location-heading">
        <div>
          <h2>Why Figures for {town.displayName} businesses?</h2>
          <Link href="/tools/accountant-fees" className={s.textLink}>
            Compare accountancy fees <ArrowUpRight size={18} aria-hidden />
          </Link>
        </div>
        <div>
          <p>{town.whyFigures}</p>
          <details>
            <summary>Working with businesses in {town.displayName}<span aria-hidden>+</span></summary>
            <p>{town.intro}</p>
          </details>
        </div>
      </section>
      <div className={s.band} id="location-faq-heading">
        <Questions items={town.faqs} />
      </div>
      <CallBanner />
      <AreasWeServeCrossLinks exclude={town.slug} />
    </div>
  );
}
