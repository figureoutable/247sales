import type { Metadata } from "next";
import { SURREY_HUB_META } from "@/data/locations";
import { LocationHub } from "@/components/locations/LocationHub";

export const metadata: Metadata = {
  title: { absolute: SURREY_HUB_META.title },
  description: SURREY_HUB_META.description,
  alternates: { canonical: "/locations/surrey" },
};

export default function SurreyHubPage() {
  return <LocationHub region="surrey" />;
}
