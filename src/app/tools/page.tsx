import { ToolWorkspace } from "@/components/tools/ToolWorkspace";
import { approvedMetadata } from "@/lib/seo";

export const metadata = {
  title: "Free business calculators for UK business owners",
  description: "Estimate tax savings, check your financial health, compare accountancy fees, forecast cash flow or calculate the time you could save on bookkeeping.",
  alternates: { canonical: "/tools" },
  ...approvedMetadata("/tools"),
};

export default function ToolsPage() {
  return <ToolWorkspace slug="cash-flow" hub />;
}
