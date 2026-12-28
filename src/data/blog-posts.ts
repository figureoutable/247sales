/**
 * Local blog posts (used when Sanity is not populated).
 * 2 posts per week for 8 weeks, backdated.
 * Amended posts (local-17 to local-20) use long-form SEO bodies from blog-post-bodies.ts.
 */

import { bodyLocal17, bodyLocal18, bodyLocal19, bodyLocal20 } from "./blog-post-bodies";
import {
  bodyLocal1,
  bodyLocal2,
  bodyLocal3,
  bodyLocal4,
  bodyLocal5,
  bodyLocal6,
  bodyLocal7,
  bodyLocal8,
  bodyLocal9,
  bodyLocal10,
  bodyLocal11,
  bodyLocal12,
  bodyLocal13,
  bodyLocal14,
  bodyLocal15,
  bodyLocal16,
} from "./blog-post-bodies-remaining";
import { GENERATED_POSTS } from "./generated-posts";
import {
  bodyLocal21,
  bodyLocal22,
  bodyLocal23,
  bodyLocal24,
  bodyLocal25,
  bodyLocal26,
} from "./blog-post-bodies-batch2";

export type LocalPost = {
  _id: string;
  title: string;
  slug: { current: string };
  category: string | null;
  publishedAt: string;
  /** Set when a post is refreshed, so Google re-checks it */
  updatedAt?: string;
  mainImage: string | null;
  excerpt: string | null;
  body: string | null; // plain text paragraphs for local posts
};

export const LOCAL_BLOG_POSTS: LocalPost[] = [
  {
    _id: "local-1",
    title: "Tax-deductible expenses for UK limited companies",
    slug: { current: "what-expenses-tax-deductible-limited-companies-uk" },
    category: "Compliance",
    publishedAt: "2025-01-02T09:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/year-end-accounts.jpg",
    excerpt:
      "Check which costs your limited company can claim, how to handle home working and client meals, and what records to keep.",
    body: bodyLocal1,
  },
  {
    _id: "local-2",
    title: "Business financial planning UK small business",
    slug: { current: "business-financial-planning-uk-small-business" },
    category: "Cash Flow",
    publishedAt: "2025-01-05T10:00:00.000Z",
    mainImage: "/blog/cash-flow-13-weeks.jpg",
    excerpt:
      "Business financial planning for UK small businesses: what to include, how often to update, and how to use the plan.",
    body: bodyLocal2,
  },
  {
    _id: "local-3",
    title: "How VAT works for UK small businesses",
    slug: { current: "how-does-vat-work-small-businesses-uk" },
    category: "VAT",
    publishedAt: "2025-01-09T09:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/vat-digital-services.jpg",
    excerpt:
      "Learn when to register, which sales count, what VAT you can reclaim and how to decide between standard, cash and flat rate accounting.",
    body: bodyLocal3,
  },
  {
    _id: "local-4",
    title: "What is a management account UK",
    slug: { current: "what-is-management-account-uk" },
    category: "Reporting",
    publishedAt: "2025-01-12T11:00:00.000Z",
    mainImage: "/blog/management-accounts-plain-english.jpg",
    excerpt:
      "What is a management account in the UK? What it should include and how to use it for your small business.",
    body: bodyLocal4,
  },
  {
    _id: "local-5",
    title: "Director salary or dividends in 2026/27?",
    slug: { current: "director-salary-vs-dividend-tax-efficiency-uk" },
    category: "Payroll",
    publishedAt: "2025-01-16T09:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/paye-payroll.jpg",
    excerpt:
      "Compare salary and dividends for a UK director using a worked example with 2026/27 dividend rates, employer National Insurance and payroll costs.",
    body: bodyLocal5,
  },
  {
    _id: "local-6",
    title: "How to improve profit margins small business UK",
    slug: { current: "how-to-improve-profit-margins-small-business-uk" },
    category: "FP&A",
    publishedAt: "2025-01-19T10:00:00.000Z",
    mainImage: "/blog/budgeting-growth.jpg",
    excerpt:
      "How to improve profit margins for a small business in the UK: gross margin, pricing, costs, and what to track.",
    body: bodyLocal6,
  },
  {
    _id: "local-7",
    title: "UK Corporation Tax rates for 2026/27",
    slug: { current: "corporation-tax-rate-uk-2025" },
    category: "Tax",
    publishedAt: "2025-01-23T09:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/corporation-tax-year-end.jpg",
    excerpt:
      "Check the 19% and 25% Corporation Tax rates, see how marginal relief works and find out how associated companies affect your thresholds.",
    body: bodyLocal7,
  },
  {
    _id: "local-8",
    title: "Fractional CFO UK small business",
    slug: { current: "fractional-cfo-uk-small-business" },
    category: "Leadership",
    publishedAt: "2025-01-26T11:00:00.000Z",
    mainImage: "/blog/fractional-cfo.jpg",
    excerpt:
      "Fractional CFO for UK small businesses: what they do, when you need one, and how to get the most from the relationship.",
    body: bodyLocal8,
  },
  {
    _id: "local-9",
    title: "Reclaiming VAT on business expenses UK",
    slug: { current: "reclaiming-vat-business-expenses-uk" },
    category: "Bookkeeping",
    publishedAt: "2025-01-30T09:00:00.000Z",
    mainImage: "/blog/xero-bookkeeping.jpg",
    excerpt:
      "Reclaiming VAT on business expenses in the UK: what you can claim, what to keep, and common mistakes to avoid.",
    body: bodyLocal9,
  },
  {
    _id: "local-10",
    title: "KPIs for small business UK",
    slug: { current: "kpis-small-business-uk" },
    category: "Reporting",
    publishedAt: "2025-02-02T10:00:00.000Z",
    mainImage: "/blog/investor-reporting.jpg",
    excerpt:
      "KPIs for small businesses in the UK: what to measure, how to present them, and how to avoid overload.",
    body: bodyLocal10,
  },
  {
    _id: "local-11",
    title: "Sole trader or limited company in 2026/27?",
    slug: { current: "sole-trader-vs-limited-company-uk-2025" },
    category: "Tax",
    publishedAt: "2025-02-06T09:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/self-assessment-deadline.jpg",
    excerpt:
      "Compare UK sole trader and limited company tax, personal liability, record keeping and the cost of taking money out of your business.",
    body: bodyLocal11,
  },
  {
    _id: "local-12",
    title: "Monthly management accounts what should they include",
    slug: { current: "monthly-management-accounts-what-include" },
    category: "Reporting",
    publishedAt: "2025-02-09T11:00:00.000Z",
    mainImage: "/blog/management-accounts-do.jpg",
    excerpt:
      "What should monthly management accounts include for a UK small business? P&L, cash, KPIs, and commentary.",
    body: bodyLocal12,
  },
  {
    _id: "local-13",
    title: "VAT Flat Rate Scheme for small businesses",
    slug: { current: "vat-flat-rate-scheme-explained" },
    category: "VAT",
    publishedAt: "2025-02-13T09:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/vat-schemes.jpg",
    excerpt:
      "Compare flat rate and standard VAT with a worked example. Check the £150,000 entry limit, the 16.5% limited cost rate and the rules for leaving.",
    body: bodyLocal13,
  },
  {
    _id: "local-14",
    title: "How to scale a small business UK finance",
    slug: { current: "how-to-scale-small-business-uk-finance" },
    category: "Cash Flow",
    publishedAt: "2025-02-16T10:00:00.000Z",
    mainImage: "/blog/runway-burn.jpg",
    excerpt:
      "How to scale a small business in the UK from a finance perspective: funding, cash flow, and the numbers that matter.",
    body: bodyLocal14,
  },
  {
    _id: "local-15",
    title: "How to complete a UK VAT return",
    slug: { current: "vat-return-uk-how-to-complete" },
    category: "Compliance",
    publishedAt: "2025-02-20T09:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/statutory-accounts.jpg",
    excerpt:
      "Work through all nine VAT return boxes, check Northern Ireland goods movements, and find out when to submit and pay HMRC.",
    body: bodyLocal15,
  },
  {
    _id: "local-16",
    title: "Best accounting software for small business UK",
    slug: { current: "best-accounting-software-small-business-uk" },
    category: "Systems",
    publishedAt: "2025-02-23T11:00:00.000Z",
    mainImage: "/blog/finance-stack.jpg",
    excerpt:
      "Best accounting software for small businesses in the UK: what to look for and how to get the most from it.",
    body: bodyLocal16,
  },
  {
    _id: "local-17",
    title: "Cash flow forecast for small business UK",
    slug: { current: "cash-flow-forecast-small-business-uk" },
    category: "Cash Flow",
    publishedAt: "2025-02-26T10:00:00.000Z",
    mainImage: "/blog/quarterly-forecast.jpg",
    excerpt:
      "How to build and use a cash flow forecast for your small business in the UK. Stay ahead of shortfalls and plan for tax and growth.",
    body: bodyLocal17,
  },
  {
    _id: "local-18",
    title: "When is UK Corporation Tax due?",
    slug: { current: "when-is-corporation-tax-due-uk" },
    category: "Tax",
    publishedAt: "2025-03-01T09:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/making-tax-digital.jpg",
    excerpt:
      "Use a worked year-end example to plan your Corporation Tax payment, company tax return and Companies House accounts. Check the rules for first accounts.",
    body: bodyLocal18,
  },
  {
    _id: "local-19",
    title: "How to read a profit and loss statement UK",
    slug: { current: "how-to-read-profit-and-loss-statement-uk" },
    category: "Reporting",
    publishedAt: "2025-03-04T11:00:00.000Z",
    mainImage: "/blog/read-pl-five-mins.jpg",
    excerpt:
      "How to read a profit and loss statement in the UK: structure, key lines, and what to look at first. Plain English guide for founders and SME owners.",
    body: bodyLocal19,
  },
  {
    _id: "local-20",
    title: "How to pay yourself as a UK company director",
    slug: { current: "pay-yourself-limited-company-director-uk" },
    category: "Compliance",
    publishedAt: "2025-03-08T09:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/directors-loans.jpg",
    excerpt:
      "Compare salary, dividends, expenses and director’s loans. Learn how to keep records, avoid surprise tax charges and repay an overdrawn loan.",
    body: bodyLocal20,
  },
  {
    _id: "local-21",
    title: "UK VAT registration threshold for 2026/27",
    slug: { current: "vat-registration-threshold-uk-2025" },
    category: "VAT",
    publishedAt: "2025-02-25T09:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/vat-digital-services.jpg",
    excerpt:
      "Check the £90,000 VAT threshold with a month-end example, the 30-day forward test, registration deadlines and temporary exceptions.",
    body: bodyLocal21,
  },
  {
    _id: "local-22",
    title: "Do I need to register for VAT in the UK?",
    slug: { current: "do-i-need-to-register-for-vat-uk" },
    category: "VAT",
    publishedAt: "2025-02-28T10:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/vat-schemes.jpg",
    excerpt:
      "Check compulsory registration dates and compare the effect of voluntary VAT registration on your prices and customer margins.",
    body: bodyLocal22,
  },
  {
    _id: "local-23",
    title: "R&D tax relief for UK small companies",
    slug: { current: "r-and-d-tax-credits-uk-small-business" },
    category: "Tax",
    publishedAt: "2025-03-02T09:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/corporation-tax-year-end.jpg",
    excerpt:
      "Check merged RDEC and enhanced R&D intensive support, qualifying costs and the notification and additional information forms required by HMRC.",
    body: bodyLocal23,
  },
  {
    _id: "local-24",
    title: "Capital allowances for UK businesses in 2026/27",
    slug: { current: "capital-allowances-explained-uk" },
    category: "Tax",
    publishedAt: "2025-03-05T10:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/making-tax-digital.jpg",
    excerpt:
      "Compare the annual investment allowance, full expensing, the 40% first-year allowance and the new 14% main pool rate for business equipment.",
    body: bodyLocal24,
  },
  {
    _id: "local-25",
    title: "How to set up payroll for your first UK employee",
    slug: { current: "how-to-set-up-payroll-uk" },
    category: "Payroll",
    publishedAt: "2025-03-07T09:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/paye-payroll.jpg",
    excerpt:
      "Register for PAYE, collect starter details, send your first payroll report to HMRC and check workplace pension duties for 2026/27.",
    body: bodyLocal25,
  },
  {
    _id: "local-26",
    title: "HMRC penalties and how to avoid them",
    slug: { current: "hmrc-penalties-how-to-avoid-them-uk" },
    category: "Compliance",
    publishedAt: "2025-03-10T10:00:00.000Z",
    updatedAt: "2026-12-28T12:00:00.000Z",
    mainImage: "/blog/statutory-accounts.jpg",
    excerpt:
      "Check Corporation Tax filing penalties from April 2026, VAT penalty points and late payments, Self Assessment deadlines and PAYE reporting rules.",
    body: bodyLocal26,
  },
];


const ALL_POSTS: LocalPost[] = [...LOCAL_BLOG_POSTS, ...GENERATED_POSTS].map(post => ({
  ...post,
  body: post.body
    // Older drafts included an editorial instruction before the opening paragraph.
    ?.replace(/^Opening paragraphs?(?: introducing the topic)?\s*\n+/i, "")
    // Point only discovery call links at the booking section. Preserve general home links.
    .replace(/(\[(?:book(?:ing)? a )?discovery call\])\(\/\)/gi, "$1(/#book)") ?? null,
}));

export function getLocalPosts(): LocalPost[] {
  return [...ALL_POSTS].sort(
    (a, b) => new Date(b.publishedAt).getTime() - new Date(a.publishedAt).getTime()
  );
}

export function getLocalPostBySlug(slug: string): LocalPost | null {
  return ALL_POSTS.find((p) => p.slug.current === slug) ?? null;
}

export function getLocalLatestPosts(count: number): LocalPost[] {
  return getLocalPosts().slice(0, count);
}
