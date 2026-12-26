import { notFound } from "next/navigation";
import { ToolWorkspace } from "@/components/tools/ToolWorkspace";
import { getTool, tools } from "@/lib/tools";
import { approvedMetadata } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

export const dynamicParams = false;
export function generateStaticParams() {
  return tools.map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: Props) {
  const tool = getTool((await params).slug);
  if (!tool) notFound();
  const path = "/tools/" + tool.slug;
  return {
    title: "Free " + tool.title.toLowerCase() + " for UK businesses",
    description: tool.description,
    alternates: { canonical: path },
    ...approvedMetadata(path),
  };
}

export default async function ToolPage({ params }: Props) {
  const tool = getTool((await params).slug);
  if (!tool) notFound();
  return <ToolWorkspace slug={tool.slug} />;
}
