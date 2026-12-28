import imageUrlBuilder from "@sanity/image-url";
import { client } from "./client";

const builder = client ? imageUrlBuilder(client) : null;

export function urlFor(source: { asset?: { _ref?: string }; _type?: string } | null) {
  if (!builder || !source?.asset?._ref) return "";
  return builder.image(source).auto("format").fit("max");
}
