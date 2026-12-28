import Link from "next/link";
import { ArrowUpRight } from "lucide-react";
import { ALL_TOWN_PAGES, LOCATIONS_PATH, SURREY_HUB_PATH, SW_LONDON_HUB_PATH, townPath } from "@/data/locations";
import s from "./Enquiry.module.css";

export const regions = {
  surrey: { name: "Surrey", path: SURREY_HUB_PATH, anchor: "locations-surrey-section" },
  "south-west-london": { name: "South West London", path: SW_LONDON_HUB_PATH, anchor: "locations-sw-section" },
} as const;

export function AreasWeServeCrossLinks({ exclude, hub = false }: { exclude?: string; hub?: boolean }) {
  return (
    <section className={s.section} aria-labelledby="areas-we-serve-heading">
      <h2 id="areas-we-serve-heading">{hub ? "Choose a region" : exclude ? "Other areas we serve" : "Areas we serve"}</h2>
      {!hub && (
        <p>Our team is based in Woking. <Link href={LOCATIONS_PATH} className={s.textLink}>View all locations</Link></p>
      )}
      <div className={s.columns}>
        {Object.values(regions).map(({ name, path, anchor }) => (
          <div key={path} id={anchor}>
            <h3><Link href={path}>{name}<ArrowUpRight aria-hidden /></Link></h3>
            <ul className={s.links}>
              {ALL_TOWN_PAGES.filter((t) => regions[t.region].path === path && t.slug !== exclude).map((t) => (
                <li key={t.slug}><Link href={townPath(t.region, t.slug)}>{t.listLabel}</Link></li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
