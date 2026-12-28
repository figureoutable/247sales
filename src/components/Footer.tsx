import Link from "next/link";
import Image from "next/image";
import {
  CAL_LINK,
  CONTACT_EMAIL,
  CONTACT_PHONE_DISPLAY,
  CONTACT_PHONE_TEL,
  FINANCE_DASHBOARD_URL,
  isExternalHref,
  TAGLINE,
  SOCIAL_LINKS,
} from "@/lib/constants";
import { LOCATIONS_PATH, SURREY_HUB_PATH, SW_LONDON_HUB_PATH, townPath } from "@/data/locations";
import { SURREY_TOWN_PAGES } from "@/data/locations-surrey-towns";
import { SW_LONDON_TOWN_PAGES } from "@/data/locations-sw-towns";
import { ArrowUpRight } from "lucide-react";
import s from "./Footer.module.css";

const groups = [
  {
    title: "Company",
    links: [
      { href: "/about", label: "Meet Josh" },
      { href: "/services", label: "Services" },
      { href: "/accountstax", label: "Accounts & tax" },
      { href: "/fractionalcfo", label: "Fractional CFO" },
      { href: LOCATIONS_PATH, label: "Locations" },
      { href: "/contact", label: "Contact" },
      { href: CAL_LINK, label: "Book a free call" },
    ],
  },
  {
    title: "Resources",
    links: [
      { href: "/tools", label: "Free tools" },
      { href: "/home-expense-calculator", label: "Home expense calculator" },
      { href: FINANCE_DASHBOARD_URL, label: "Finance dashboard" },
      { href: "/checklists", label: "Checklists" },
      { href: "/blog", label: "Blog" },
    ],
  },
  {
    title: "Surrey",
    hub: SURREY_HUB_PATH,
    links: SURREY_TOWN_PAGES.map(town => ({ href: townPath(town.region, town.slug), label: town.listLabel })),
  },
  {
    title: "South West London",
    hub: SW_LONDON_HUB_PATH,
    links: SW_LONDON_TOWN_PAGES.map(town => ({ href: townPath(town.region, town.slug), label: town.listLabel })),
  },
];

const SOCIAL_ICONS: Record<keyof typeof SOCIAL_LINKS, { label: string; path: string }> = {
  youtube: { label: "YouTube", path: "M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" },
  tiktok: { label: "TikTok", path: "M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88 2.1V9.4a6.84 6.84 0 0 0 5.91 6.8 6.83 6.83 0 0 0 6.9-2.48v-5.2a8.16 8.16 0 0 0 4.12 1.11v-3.4a4.85 4.85 0 0 1-1-.1z" },
  instagram: { label: "Instagram", path: "M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.849 0 3.205-.012 3.584-.069 4.919-.149 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07-3.204 0-3.584-.012-4.849-.07-3.26-.149-4.771-1.699-4.919-4.92-.058-1.265-.07-1.644-.07-4.849 0-3.204.013-3.583.07-4.919.149-3.227 1.664-4.771 4.919-4.919 1.266-.057 1.645-.069 4.849-.069zm0-2.163c-3.259 0-3.667.014-4.947.072-4.358.2-6.78 2.618-6.98 6.98-.059 1.281-.073 1.689-.073 4.948 0 3.259.014 3.668.072 4.948.2 4.358 2.618 6.78 6.98 6.98 1.281.058 1.689.072 4.948.072 3.259 0 3.668-.014 4.948-.072 4.354-.2 6.782-2.618 6.979-6.98.059-1.28.073-1.689.073-4.948 0-3.259-.014-3.667-.072-4.947-.196-4.354-2.617-6.78-6.979-6.98-1.281-.059-1.69-.073-4.949-.073zm0 5.838c-3.403 0-6.162 2.759-6.162 6.162s2.759 6.163 6.162 6.163 6.162-2.759 6.162-6.163c0-3.403-2.759-6.162-6.162-6.162zm0 10.162c-2.209 0-4-1.79-4-4 0-2.209 1.791-4 4-4s4 1.791 4 4c0 2.21-1.791 4-4 4zm6.406-11.845c-.796 0-1.441.645-1.441 1.44s.645 1.44 1.441 1.44c.795 0 1.439-.645 1.439-1.44s-.644-1.44-1.439-1.44z" },
  linkedin: { label: "LinkedIn", path: "M20.447 20.452h-3.554v-5.569c0-1.328-.027-3.037-1.852-3.037-1.853 0-2.136 1.445-2.136 2.939v5.667H9.351V9h3.414v1.561h.046c.477-.9 1.637-1.85 3.37-1.85 3.601 0 4.267 2.37 4.267 5.455v6.286zM5.337 7.433c-1.144 0-2.063-.926-2.063-2.065 0-1.138.92-2.063 2.063-2.063 1.14 0 2.064.925 2.064 2.063 0 1.139-.925 2.065-2.064 2.065zm1.782 13.019H3.555V9h3.564v11.452zM22.225 0H1.771C.792 0 0 .774 0 1.729v20.542C0 23.227.792 24 1.771 24h20.451C23.2 24 24 23.227 24 22.271V1.729C24 .774 23.2 0 22.222 0h.003z" },
};

export function Footer() {
  return (
    <footer className={s.footer}>
      <div className={s.wrap}>
        <div className={s.directory}>
          <div className={s.brand}>
            <div>
              <Link href="/" className={s.logo} aria-label="Figures home">
                <Image src="/figures-logo.jpg" alt="Figures" width={160} height={90} unoptimized />
              </Link>
              <p>{TAGLINE}</p>
            </div>
            <address className={s.contact}>
              <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
              <a href={`tel:${CONTACT_PHONE_TEL}`}>{CONTACT_PHONE_DISPLAY}</a>
            </address>
            <div className={s.socials}>
              {(Object.keys(SOCIAL_LINKS) as (keyof typeof SOCIAL_LINKS)[]).map(key => (
                <a key={key} href={SOCIAL_LINKS[key]} target="_blank" rel="noopener noreferrer"
                  aria-label={SOCIAL_ICONS[key].label}>
                  <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                    <path d={SOCIAL_ICONS[key].path} />
                  </svg>
                </a>
              ))}
            </div>
          </div>

          <nav className={s.links} aria-label="Footer">
            {groups.map(({ title, hub, links }) => (
              <div key={title}>
                <h2>{hub ? <Link href={hub}>{title} <ArrowUpRight size={15} aria-hidden /></Link> : title}</h2>
                <ul>
                  {links.map(({ href, label }) => (
                    <li key={href}>
                      {isExternalHref(href) ? (
                        <a href={href} target="_blank" rel="noopener noreferrer">
                          {label} <ArrowUpRight size={14} aria-hidden />
                        </a>
                      ) : <Link href={href}>{label}</Link>}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </nav>
        </div>

        <div className={s.legal}>
          <p>© {new Date().getFullYear()} Figures &amp; Finance Limited</p>
          <Link href="/privacypolicy">Privacy policy</Link>
        </div>
      </div>
    </footer>
  );
}
