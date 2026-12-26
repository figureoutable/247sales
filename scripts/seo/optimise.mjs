import { readFileSync } from "node:fs";
import { metadataIndex } from "../../src/lib/approved-seo.mjs";

const approvals = JSON.parse(
  readFileSync(new URL("../../src/data/seo-approved.json", import.meta.url), "utf8"),
);

// Deliberately curated copy. Neither page HTML nor search terms can supply text to publish.
const candidates = new Map();
function offer(path, heading, description) {
  candidates.set(path, { path, title: heading + " | Figures", description });
}

const regions = {
  surrey: ["Woking", "Guildford", "Walton-on-Thames", "Epsom", "Staines-upon-Thames", "Redhill", "Camberley"],
  "south-west-london": ["Kingston upon Thames", "Richmond", "Wimbledon", "Sutton", "Twickenham"],
};
for (const [region, towns] of Object.entries(regions)) {
  for (const town of towns) {
    const slug = town.toLowerCase().replaceAll(" ", "-");
    offer(
      "/locations/" + region + "/" + slug,
      "Business accountants for " + town,
      "Run a business in " +
        town +
        "? Our Woking team can handle your bookkeeping, payroll and tax. Talk to us about the work you’d like to hand over.",
    );
  }
}
offer(
  "/services/statutory-accounts-tax",
  "Company accounts and corporation tax",
  "Get help preparing your year-end accounts and corporation tax return. We’ll agree who handles each filing and when we need your records.",
);
offer(
  "/services/payroll-paye",
  "Outsourced payroll and PAYE for small employers",
  "Hand over your monthly payroll, payslips and HMRC submissions. We also help with new starters, leavers and year-end payroll forms.",
);
offer(
  "/services/bookkeeping-xero",
  "Xero bookkeeping for small businesses",
  "We reconcile your bank accounts, organise receipts and keep Xero up to date. Find out which monthly tasks you can hand over.",
);
offer(
  "/services/fractional-cfo",
  "Part-time CFO support for founders",
  "Work with a fractional CFO on funding, hiring and financial planning. Get help preparing for your next board meeting or investor discussion.",
);
offer(
  "/services/management-reporting",
  "Monthly management accounts and reporting",
  "See how actual results compare with your budget. We prepare monthly reports on cash flow, performance and the outlook for your business.",
);
offer(
  "/services/vat",
  "VAT registration, returns and scheme advice",
  "Deciding whether to register for VAT or which scheme to use? Talk to Figures about VAT registration, returns and record keeping.",
);
offer(
  "/services/cash-flow-management",
  "Cash flow forecasts for small businesses",
  "See when cash could run low with a rolling 13-week forecast. Compare customer payments with upcoming payroll, tax and supplier bills.",
);
offer(
  "/services/board-investor-reporting",
  "Board packs and investor updates",
  "Prepare for your next board meeting with financial reports, performance measures and commentary that explain changes in your business.",
);
offer(
  "/services/budgeting-forecasting",
  "Business budgets and quarterly forecasts",
  "Plan your annual budget and update your forecast as sales and costs change. We help you compare options before you commit to new spending.",
);
offer(
  "/tools",
  "Free finance calculators for UK businesses",
  "Compare accountant fees, forecast cash flow and explore how much bookkeeping time you could save with five free tools from Figures.",
);
offer(
  "/tools/accountant-fees",
  "Compare your accountant’s fees with a new quote",
  "Enter your current fees and an alternative quote. Compare the annual costs and check which services each accountant includes.",
);
offer(
  "/tools/financial-health",
  "How healthy are your business finances?",
  "Get a financial health score for your business and see which areas deserve a closer look. Use the results to plan your next finance review.",
);
offer(
  "/tools/tax-savings",
  "Estimate tax savings on business expenses",
  "See how an eligible business expense could affect your tax bill using a rate you choose. Get a checklist for a conversation with your accountant.",
);
offer(
  "/tools/cash-flow",
  "Free three-month cash flow forecast",
  "Use your starting balance, expected receipts and payments to estimate monthly cash balances and spot potential shortfalls in the next three months.",
);
offer(
  "/tools/bookkeeping-time",
  "How many hours could you save on bookkeeping?",
  "Estimate how much time you spend keeping the books and how many hours you could free up by handing over some of the work.",
);
offer(
  "/blog/cash-flow-forecast-small-business-uk",
  "How to forecast cash flow for a small business",
  "Learn how to build a cash flow forecast, spot a shortfall and plan for upcoming tax payments and growth in your UK business.",
);
offer(
  "/blog/how-to-read-profit-and-loss-statement-uk",
  "How to read a profit and loss statement",
  "A guide for UK business owners to the main lines on a profit and loss statement, how the report is structured and where to look first.",
);
offer(
  "/blog/pay-yourself-limited-company-director-uk",
  "Paying yourself as a UK company director",
  "Explore the differences between salary, dividends and director’s loans when taking money out of a UK limited company.",
);
offer(
  "/blog/do-i-need-to-register-for-vat-uk",
  "When do you need to register for VAT in the UK?",
  "Understand the difference between compulsory and voluntary VAT registration and what to consider before registering your UK business.",
);
offer(
  "/blog/how-to-set-up-payroll-uk",
  "How to set up payroll for your first employee",
  "A guide to setting up UK payroll, from registering with HMRC and choosing software to real-time reporting and automatic enrolment.",
);
offer(
  "/blog/vat-bad-debt-relief-uk",
  "Can you reclaim VAT on unpaid invoices?",
  "Learn how VAT bad debt relief works in the UK, when it may apply to unpaid invoices and what a small business needs to make a claim.",
);
offer(
  "/blog/vat-margin-scheme-uk-second-hand-goods",
  "The VAT margin scheme for second-hand goods",
  "Check which second-hand goods may qualify, what records you need and how VAT is worked out on the margin when you sell an item.",
);
metadataIndex([...candidates.values()]);

// Use search data only to select and prioritise candidates. No private query data in exports.
export function optimise({ pages = [], issues = [], rows = [] } = {}, approved = approvals) {
  const previous = metadataIndex(approved);
  const suggestions = [];
  const checked = new Map(pages.map((p) => [p.path, p]));
  for (const [path, proposed] of candidates) {
    const p = checked.get(path);
    if (!p || previous.has(path) || (p.title === proposed.title && p.description === proposed.description))
      continue;
    const errors = new Set(issues.filter((i) => i.path === path).map((i) => i.code));
    if (["noindex", "canonical", "http", "fetch"].some((code) => errors.has(code))) continue;
    const signals = rows.filter((r) => r.path === path && r.impressions >= 50);
    let reason;
    if (!p.title || !p.description) reason = "Fill missing search metadata.";
    else if (errors.has("duplicate-title") || errors.has("duplicate-description"))
      reason = "Distinguish this page from another search result.";
    else if (errors.has("local-title")) reason = "Name the town in the page title.";
    else if (signals.some((r) => r.position <= 10 && r.ctr < 0.02))
      reason = "Test a clearer offer for a top-ten result with low click-through.";
    else if (signals.some((r) => r.delta <= -3)) reason = "Test fresh wording after a drop in clicks.";
    else if (p.title.length > 60 || p.description.length > 158)
      reason = "Shorten long search metadata for easier scanning.";
    if (reason) suggestions.push({ ...proposed, reason });
  }
  const reviewFile = [
    ...previous.values(),
    ...suggestions.map(({ path, title, description }) => ({ path, title, description })),
  ];
  return { suggestions, reviewFile };
}
