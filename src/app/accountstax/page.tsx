import type { Metadata } from "next";
import { AccountsLanding } from "@/components/landing/AccountsLanding";

export const metadata: Metadata = {
  title: "Accounts & Tax for Small Businesses",
  alternates: { canonical: "/accountstax" },
  description: "Bookkeeping, payroll, VAT, year-end accounts and tax for small businesses in Surrey and across the UK. Book a free call with Figures.",
};

export default function AccountsTaxPage() {
  return <AccountsLanding />;
}
