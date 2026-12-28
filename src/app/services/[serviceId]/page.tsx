import { approvedMetadata } from "@/lib/seo";
import type { Metadata } from "next";
import Link from "next/link";
import { ArrowLeft, CircleCheck, Plus } from "lucide-react";
import { CallBanner, EnquiryHero, Questions } from "@/components/locations/EnquiryUI";
import s from "@/components/locations/Enquiry.module.css";
import { notFound } from "next/navigation";
import { SERVICES } from "@/lib/constants";
import { serviceTool } from "@/lib/tool-links.mjs";
import { SERVICE_PAGES } from "@/data/service-pages";
import { AreasWeServeCrossLinks } from "@/components/locations/AreasWeServeCrossLinks";

type Props = { params: Promise<{ serviceId: string }> };

/** Search-friendly page titles. "| Figures" is added by the root layout. */
const SEO_TITLES: Record<string, string> = {
  "statutory-accounts-tax": "Year-End Accounts & Corporation Tax Accountants",
  "payroll-paye": "Payroll & PAYE Services for Small Businesses",
  "bookkeeping-xero": "Bookkeeping & Xero Accountants for Small Businesses",
  "fractional-cfo": "Fractional CFO Services for UK Startups",
  "management-reporting": "Management Accounts & Board Reporting",
  vat: "VAT Accountants for Small Businesses",
  "cash-flow-management": "Cash Flow Forecasting for Startups & SMEs",
  "board-investor-reporting": "Board & Investor Reporting for Startups",
  "budgeting-forecasting": "Budgeting & Forecasting Services",
};

function getService(serviceId: string) {
  return SERVICES.find((s) => s.id === serviceId) ?? null;
}

export function generateStaticParams() {
  return SERVICES.map((s) => ({ serviceId: s.id }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { serviceId } = await params;
  const service = getService(serviceId);
  if (!service) return { title: "Service not found" };

  return {
    title: SEO_TITLES[service.id] ?? service.title,
    description: service.description,
    ...approvedMetadata(`/services/${service.id}`),
    alternates: { canonical: `/services/${service.id}` },
  };
}

export default async function ServicePage({ params }: Props) {
  const { serviceId } = await params;
  const service = getService(serviceId);
  if (!service) notFound();

  const content = SERVICE_PAGES[service.id as keyof typeof SERVICE_PAGES];
  if (!content) notFound();
  const tool = serviceTool(service.id);

  const lastSpace = service.title.lastIndexOf(" ") + 1;
  const practicalities = [
    { title: "What we need from you", items: content.whatWeNeedFromYou },
    { title: "Typical timeline", items: content.typicalTimeline },
    { title: "Things to keep in mind", items: content.itemsToNote },
  ];

  return (
    <div className={s.page}>
      <EnquiryHero
        eyebrow={<Link href="/services"><ArrowLeft size={18} aria-hidden /> All services</Link>}
        title={<>{service.title.slice(0, lastSpace)}<span>{service.title.slice(lastSpace)}</span></>}
        intro={content.intro}
        secondary={tool ?? { path: "#how-we-work", label: "See how we work" }}
      >
        <section className={s.console}>
          <h2>What’s included</h2>
          <ul className={s.scope}>
            {content.whatWeDo.map((item) => (
              <li key={item}><CircleCheck aria-hidden size={21} />{item}</li>
            ))}
          </ul>
        </section>
      </EnquiryHero>
      <div className={s.band}>
        <section className={s.row} id="how-we-work">
          <div>
            <h2>How we work</h2>
            <p>{service.whoFor}</p>
          </div>
          <ol className={s.steps}>
            {content.howWeWork.map((item, i) => (
              <li key={item}><span aria-hidden>{String(i + 1).padStart(2, "0")}</span>{item}</li>
            ))}
          </ol>
        </section>
      </div>
      <section className={s.row}>
        <h2>Getting started</h2>
        <div>
          {practicalities.map(({ title, items }) => (
            <details key={title}>
              <summary>{title}<Plus aria-hidden /></summary>
              <ul>{items.map((item) => <li key={item}>{item}</li>)}</ul>
            </details>
          ))}
          <details>
            <summary>More about our service<Plus aria-hidden /></summary>
            {content.extraCopy.map((p) => <p key={p}>{p}</p>)}
          </details>
        </div>
      </section>
      <div className={s.band}><Questions items={content.faqs} /></div>
      <CallBanner />
      <AreasWeServeCrossLinks />
    </div>
  );
}
