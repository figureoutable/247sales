import Link from "next/link";
import { ArrowUpRight, ChevronRight, MapPin } from "lucide-react";
import {
  ALL_TOWN_PAGES,
  LOCATIONS_PATH,
  LOCATIONS_ROOT_INTRO,
  SURREY_HUB_INTRO,
  SW_LONDON_HUB_INTRO,
  townPath,
  type LocationRegion,
} from "@/data/locations";
import { LocalBusinessJsonLd } from "./LocalBusinessJsonLd";
import { AreasWeServeCrossLinks, regions } from "./AreasWeServeCrossLinks";
import { AreaFinder } from "./EnquiryFinder";
import { CallBanner, EnquiryHero, ServiceLinks } from "./EnquiryUI";
import s from "./Enquiry.module.css";

export function LocationHub({ region }: { region?: LocationRegion }) {
  const area = region ? regions[region].name : "Surrey and South West London";
  const towns = ALL_TOWN_PAGES.filter((t) => !region || t.region === region);
  const places = towns.map((t) => ({ name: t.displayName, href: townPath(t.region, t.slug) }));
  const surrey = region === "surrey";
  return (
    <div className={s.page}>
      <LocalBusinessJsonLd areaServed={area} />
      <EnquiryHero
        eyebrow={region ? (
          <nav aria-label="Breadcrumb">
            <Link href={LOCATIONS_PATH}>Areas we serve</Link><ChevronRight size={16} aria-hidden />{area}
          </nav>
        ) : <><MapPin size={18} aria-hidden /> Based in Woking</>}
        title={region ? <>Accountants in <span>{area}</span></> : <>Areas we <span>serve</span></>}
        intro={region
          ? `We help small businesses across ${area} with bookkeeping, payroll, tax and financial planning. Meet us locally or work with us online.`
          : "Meet your local team of chartered accountants for Surrey and South West London. Find your town or talk to us about your business."}
        secondary={{ path: region ? "#location-services-heading" : "/services", label: "Explore our services" }}
      >
        <AreaFinder places={places} />
      </EnquiryHero>
      <div className={s.band}>
        {region ? (
          <section className={s.section} id={surrey ? "surrey-towns-heading" : "sw-towns-heading"}>
            <h2>Where we work in {area}</h2>
            <div className={s.columns}>
              {towns.map((t) => (
                <article key={t.slug}>
                  <h3><Link href={townPath(region, t.slug)}>{t.displayName}<ArrowUpRight aria-hidden /></Link></h3>
                  <p>{t.hubBlurb}</p>
                </article>
              ))}
            </div>
          </section>
        ) : <AreasWeServeCrossLinks hub />}
      </div>
      <section className={s.row}>
        <h2>Working with Figures</h2>
        <p>{region ? (surrey ? SURREY_HUB_INTRO : SW_LONDON_HUB_INTRO) : LOCATIONS_ROOT_INTRO}</p>
      </section>
      {region && <ServiceLinks area={area} />}
      <CallBanner />
    </div>
  );
}
