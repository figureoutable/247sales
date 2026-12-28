import type { Metadata } from "next";
import { SW_LONDON_HUB_META } from "@/data/locations";
import { LocationHub } from "@/components/locations/LocationHub";

export const metadata: Metadata = {
  title: { absolute: SW_LONDON_HUB_META.title },
  description: SW_LONDON_HUB_META.description,
  alternates: { canonical: "/locations/south-west-london" },
};

export default function SouthWestLondonHubPage() {
  return <LocationHub region="south-west-london" />;
}
