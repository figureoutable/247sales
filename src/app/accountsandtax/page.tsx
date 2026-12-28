import type { Metadata } from "next";
import { AccountsLanding } from "@/components/landing/AccountsLanding";

export const metadata: Metadata = {
  title: "Accounts & Tax for Small Businesses",
  // The paid campaign keeps its URL and points search engines to the main service.
  alternates: { canonical: "/accountstax" },
  description: "Accounting and tax for UK businesses. Bookkeeping, VAT, year-end accounts and tax taken care of. Book a free call with Figures.",
};

export default function AccountsAndTaxPage() {
  return <AccountsLanding campaign />;
}
