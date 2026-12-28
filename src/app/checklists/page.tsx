import type { Metadata } from "next";
import { ChecklistsSection } from "@/components/ChecklistsSection";
import { EnquiryStrip } from "@/components/landing/LeadSections";
import s from "@/components/landing/Landing.module.css";

export const metadata: Metadata = {
  title: "Free Accounting Checklists for UK Small Businesses",
  description: "Free year-end accounts, self assessment, and new company checklists for UK founders and small businesses.",
  alternates: { canonical: "/checklists" },
};

export default function ChecklistsPage() {
  return <>
    <ChecklistsSection className={`${s.wrap} ${s.resource}`} heading="h1" />
    <EnquiryStrip title="Missing a document?" body="Tell us what you’re working on. We’ll help you work out what you need and where to find it." />
  </>;
}
