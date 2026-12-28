"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useRef, useState } from "react";
import { ArrowUpRight, ChevronDown, Menu, Phone, X } from "lucide-react";
import { CAL_LINK, CONTACT_PHONE_DISPLAY, CONTACT_PHONE_TEL, FINANCE_DASHBOARD_URL, SERVICES } from "@/lib/constants";
import s from "./Header.module.css";

const pages = [
  ["/tools", "Free tools"],
  ["/about", "Meet Josh"],
  ["/blog", "Blog"],
  ["/contact", "Contact"],
];

export function Header({ hideMainNav = false }: { hideMainNav?: boolean }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [servicesOpen, setServicesOpen] = useState(false);
  const menu = useRef<HTMLButtonElement>(null);
  const services = useRef<HTMLButtonElement>(null);

  function closeAll() {
    setOpen(false);
    setServicesOpen(false);
  }

  return (
    <header className={s.header}
      onBlur={event => { if (!event.currentTarget.contains(event.relatedTarget)) closeAll(); }}
      onKeyDown={event => {
        if (event.key !== "Escape") return;
        if (servicesOpen) {
          setServicesOpen(false);
          services.current?.focus();
        } else if (open) {
          closeAll();
          menu.current?.focus();
        }
      }}>
      <div className={s.bar}>
        <Link href="/" aria-label="Figures home" onClick={closeAll}>
          <Image className={s.logo} src="/figures-logo.jpg" alt="Figures" width={200} height={56} priority unoptimized />
        </Link>
        {!hideMainNav && (
          <nav id="navigation" className={s.navigation} aria-label="Main" data-open={open}>
            <div className={s.services} onBlur={event => {
              if (!event.currentTarget.contains(event.relatedTarget)) setServicesOpen(false);
            }}>
              <button ref={services} aria-controls="service-links" aria-expanded={servicesOpen}
                onClick={() => setServicesOpen(!servicesOpen)}>
                Services <ChevronDown size={16} aria-hidden />
              </button>
              <div id="service-links" className={s.links} hidden={!servicesOpen}>
                <Link href="/services" onClick={closeAll}>View all services <ArrowUpRight size={18} aria-hidden /></Link>
                {SERVICES.map(item =>
                  <Link key={item.id} href={`/services/${item.id}`} onClick={closeAll}>{item.title}</Link>
                )}
                <Link href={FINANCE_DASHBOARD_URL} onClick={closeAll}>Custom finance dashboards</Link>
              </div>
            </div>
            {pages.map(([href, title]) =>
              <Link key={href} href={href} aria-current={pathname === href ? "page" : undefined} onClick={closeAll}>{title}</Link>
            )}
            <a className={s.mobilePhone} href={`tel:${CONTACT_PHONE_TEL}`} onClick={closeAll}>{CONTACT_PHONE_DISPLAY}</a>
          </nav>
        )}
        <div className={s.end}>
          <a href={`tel:${CONTACT_PHONE_TEL}`} className={s.phone} data-campaign={hideMainNav}>
            <Phone size={17} strokeWidth={1.8} aria-hidden />{CONTACT_PHONE_DISPLAY}
          </a>
          <a href={hideMainNav || pathname === "/" ? "#book" : CAL_LINK} className={s.call} onClick={closeAll}>
            Book a free call <ArrowUpRight aria-hidden size={18} strokeWidth={2.3} />
          </a>
          {!hideMainNav && (
            <button type="button" ref={menu} className={s.menu} aria-label={open ? "Close menu" : "Menu"}
              aria-expanded={open} aria-controls="navigation" onClick={() => open ? closeAll() : setOpen(true)}>
              {open ? <X aria-hidden /> : <Menu aria-hidden />}
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
