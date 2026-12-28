import type { Metadata } from "next";
import { siteOpenGraph } from "@/lib/seo";
import { AccountsLanding } from "@/components/landing/AccountsLanding";

export const metadata: Metadata = {
  title: "Accounts & Tax for Small Businesses",
  // The paid campaign keeps its URL and points search engines to the main service.
  alternates: { canonical: "/accountstax" },
  openGraph: {
    ...siteOpenGraph,
    type: "website",
    url: "/accountstax",
    images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: "Figures Chartered Accountants" }],
  },
  description: "Accounting and tax for UK businesses. Bookkeeping, VAT, year-end accounts and tax taken care of. Book a free call with Figures.",
};

export default function AccountsAndTaxPage() {
  return <AccountsLanding campaign />;
}
