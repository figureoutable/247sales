import type { Metadata } from "next";
import { LOCATIONS_ROOT_META } from "@/data/locations";
import { LocationHub } from "@/components/locations/LocationHub";

export const metadata: Metadata = {
  title: { absolute: LOCATIONS_ROOT_META.title },
  description: LOCATIONS_ROOT_META.description,
  alternates: { canonical: "/locations" },
};

export default function LocationsHubPage() {
  return <LocationHub />;
}
