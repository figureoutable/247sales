import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { client } from "@/sanity/lib/client";
import { postBySlugQuery } from "@/sanity/lib/queries";
import { PortableText } from "@portabletext/react";
import type { PortableTextBlock } from "@portabletext/types";
import { getLocalPostBySlug } from "@/data/blog-posts";
import { ArticleJsonLd } from "@/components/ArticleJsonLd";
import { articleTool } from "@/lib/tool-links.mjs";
import { approvedMetadata, seoDescription, seoTitle, siteOpenGraph } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

type SanityPost = {
  _id: string;
  title: string;
  slug: { current: string };
  category: string | null;
  publishedAt: string;
  mainImage: string | null;
  body: PortableTextBlock[] | null;
  excerpt: string | null;
};

async function getPostFromSanity(slug: string): Promise<SanityPost | null> {
  if (!client) return null;
  try {
    return await client.fetch<SanityPost | null>(postBySlugQuery, { slug });
  } catch {
    return null;
  }
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const sanityPost = await getPostFromSanity(slug);
  const canonical = `/blog/${slug}`;
  if (sanityPost)
    return {
      title: seoTitle(sanityPost.title),
      description: seoDescription(sanityPost.excerpt),
      ...approvedMetadata(canonical),
      alternates: { canonical },
      openGraph: { ...siteOpenGraph, type: "article", publishedTime: sanityPost.publishedAt },
    };
  const localPost = getLocalPostBySlug(slug);
  if (localPost)
    return {
      title: seoTitle(localPost.title),
      description: seoDescription(localPost.excerpt),
      ...approvedMetadata(canonical),
      alternates: { canonical },
      openGraph: {
        ...siteOpenGraph,
        type: "article",
        publishedTime: localPost.publishedAt,
        modifiedTime: localPost.updatedAt ?? localPost.publishedAt,
      },
    };
  return { title: "Post not found" };
}

// Offer only relevant, vetted destinations. Article prose and citations stay untouched.
const relatedLinks: [RegExp, string, string][] = [
  [/\b(home office|work(?:ing)? from home|use of home)\b/i, "/home-expense-calculator", "Calculate home office costs"],
  [/\b(expenses?|deductions?|deductible)\b/i, "/tax-deductible-expenses", "Check business expenses"],
  [/\b(making tax digital|mtd)\b/i, "/mtdincometax", "Making Tax Digital for Income Tax"],
  [/\bvat\b/i, "/services/vat", "VAT registration and returns"],
  [/\b(payroll|paye|rti|pensions?)\b/i, "/services/payroll-paye", "Payroll and PAYE"],
  [/\b(cash[ -]?flow|late payments?|unpaid invoices?)\b/i, "/services/cash-flow-management", "Manage cash flow"],
  [/\b(budget(?:ing|s)?|forecast(?:ing|s)?)\b/i, "/services/budgeting-forecasting", "Budgeting and forecasting"],
  [/\b(bookkeeping|xero|reconciliation)\b/i, "/services/bookkeeping-xero", "Bookkeeping and Xero"],
  [/\b(management accounts|management reporting|kpis?)\b/i, "/services/management-reporting", "Management reports"],
  [/\b(cfo|fundraising|raising capital)\b/i, "/services/fractional-cfo", "Fractional CFO support"],
  [/\b(investors?|board reports?)\b/i, "/services/board-investor-reporting", "Board and investor reports"],
  [/\b(corporation tax|annual accounts|statutory accounts|year[ -]end)\b/i, "/services/statutory-accounts-tax", "Accounts and corporation tax"],
];

function RelatedSupport({ title, category }: { title: string; category?: string | null }) {
  const topics = [title, category || ""];
  const links = new Map<string, string>();
  // A title-specific calculator should not displace existing service links.
  const tool = articleTool(title);
  for (const topic of topics) {
    for (const [match, href, label] of relatedLinks) {
      if (match.test(topic) && links.size < 2) links.set(href, label);
    }
  }
  if (!links.size && !tool) return null;
  return (
    <nav aria-label="Related tools and services" className="mt-10 border-t border-slate-200 pt-6 dark:border-zinc-700">
      <h2 className="text-lg font-bold text-slate-900 dark:text-white">Related tools and services</h2>
      {tool && (
        <Link
          href={tool.path}
          className="mt-4 inline-flex items-center gap-3 rounded-xl bg-[#c9f936] px-4 py-3 font-semibold text-black transition-colors hover:bg-lime-300"
        >
          {tool.label} <span aria-hidden="true">→</span>
        </Link>
      )}
      {links.size > 0 && (
        <ul className="mt-3 flex flex-wrap gap-x-6 gap-y-3">
          {Array.from(links, ([href, label]) => (
            <li key={href}>
              <Link href={href} className="font-medium underline underline-offset-4 hover:decoration-2">
                {label} <span aria-hidden="true">↗</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </nav>
  );
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const sanityPost = await getPostFromSanity(slug);
  const localPost = getLocalPostBySlug(slug);

  if (sanityPost) {
    return (
      <article className="px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <ArticleJsonLd title={sanityPost.title} description={sanityPost.excerpt} slug={sanityPost.slug.current} publishedAt={sanityPost.publishedAt} image={sanityPost.mainImage} />
        <div className="mx-auto max-w-3xl">
          <Link
            href="/blog"
            className="inline-flex items-center text-sm font-medium text-black hover:underline dark:text-white"
          >
            <svg className="mr-1 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to blog
          </Link>
          {sanityPost.category && (
            <span className="mt-4 block text-xs font-medium uppercase tracking-wide text-black dark:text-white">
              {sanityPost.category}
            </span>
          )}
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
            {sanityPost.title}
          </h1>
          <time dateTime={sanityPost.publishedAt} className="mt-4 block text-slate-500">
            {new Date(sanityPost.publishedAt).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </time>
          {sanityPost.mainImage && (
            <div className="relative mt-8 aspect-video overflow-hidden rounded-2xl bg-slate-100">
              <Image
                src={sanityPost.mainImage}
                alt=""
                fill
                className="object-cover"
                priority
                sizes="(max-width: 768px) 100vw, 672px"
              />
            </div>
          )}
          {sanityPost.body && (
            <div className="blog-prose mt-10">
              <PortableText value={sanityPost.body} />
            </div>
          )}
          {!sanityPost.body && sanityPost.excerpt && (
            <p className="mt-10 text-lg text-slate-600 dark:text-zinc-400">{sanityPost.excerpt}</p>
          )}
          <RelatedSupport title={sanityPost.title} category={sanityPost.category} />
        </div>
      </article>
    );
  }

  if (localPost) {
    return (
      <article className="px-4 py-16 sm:px-6 sm:py-20 lg:px-8 lg:py-24">
        <ArticleJsonLd title={localPost.title} description={localPost.excerpt} slug={localPost.slug.current} publishedAt={localPost.publishedAt} updatedAt={localPost.updatedAt} image={localPost.mainImage} />
        <div className="mx-auto max-w-3xl">
          <Link
            href="/blog"
            className="inline-flex items-center text-sm font-medium text-black hover:underline dark:text-white"
          >
            <svg className="mr-1 h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
            </svg>
            Back to blog
          </Link>
          {localPost.category && (
            <span className="mt-4 block text-xs font-medium uppercase tracking-wide text-black dark:text-white">
              {localPost.category}
            </span>
          )}
          <h1 className="mt-2 text-4xl font-bold tracking-tight text-slate-900 dark:text-white sm:text-5xl">
            {localPost.title}
          </h1>
          <time dateTime={localPost.updatedAt ?? localPost.publishedAt} className="mt-4 block text-slate-500">
            {localPost.updatedAt ? "Updated " : ""}
            {new Date(localPost.updatedAt ?? localPost.publishedAt).toLocaleDateString("en-GB", {
              day: "numeric",
              month: "long",
              year: "numeric",
            })}
          </time>
          {localPost.mainImage && (
            <div className="relative mt-8 aspect-video overflow-hidden rounded-2xl bg-slate-100">
              <Image
                src={localPost.mainImage}
                alt=""
                fill
                className="object-cover"
                priority
                sizes="(max-width: 768px) 100vw, 672px"
              />
            </div>
          )}
          <div className="blog-prose mt-10">
            {localPost.body ? (
              localPost.body.includes("##") ? (
                <ReactMarkdown remarkPlugins={[remarkGfm]}>{localPost.body}</ReactMarkdown>
              ) : (
                localPost.body.split("\n\n").map((paragraph, i) => (
                  <p key={i} className="mb-4 last:mb-0">
                    {paragraph}
                  </p>
                ))
              )
            ) : localPost.excerpt ? (
              <p className="text-lg">{localPost.excerpt}</p>
            ) : null}
          </div>
          <RelatedSupport title={localPost.title} category={localPost.category} />
        </div>
      </article>
    );
  }

  notFound();
}
