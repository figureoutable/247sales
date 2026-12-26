import type { Metadata } from "next";
import { ChecklistsSection } from "@/components/ChecklistsSection";

export const metadata: Metadata = {
  title: "Free Accounting Checklists for UK Small Businesses",
  description:
    "Free year-end accounts, self assessment, and new company checklists for UK founders and small businesses.",
  alternates: { canonical: "/checklists" },
};

export default function ChecklistsPage() {
  return (
    <div className="px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
      <div className="mx-auto max-w-6xl">
        <ChecklistsSection heading="h1" />
      </div>
    </div>
  );
}
