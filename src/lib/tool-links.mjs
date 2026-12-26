// Keep destinations explicit. Neither article text nor user input can create a path.
const links = [
  {
    path: "/tools/accountant-fees",
    label: "Compare two accountancy quotes",
    title: /\b(?:(?:switch(?:ing)?(?: to)?|chang(?:e|ing)|choos(?:e|ing)|hir(?:e|ing)|find(?:ing)?) (?:(?:an?|your|my) )?(?:new )?accountants?|accountan(?:t'?s?|cy) fees?)\b/i,
    services: [],
  },
  {
    path: "/tools/cash-flow",
    label: "Forecast your next three months of cash flow",
    title: /\b(?:cash[ -]?flow|working capital|late (?:payments?|paying clients?)|overdue invoices?|accounts receivable)\b/i,
    services: ["cash-flow-management", "budgeting-forecasting"],
  },
  {
    path: "/tools/financial-health",
    label: "Check your business’s financial health",
    title: /\b(?:financial health|management accounts?|balance sheet|profit (?:and|&) loss|financial model|fractional CFO|KPIs?|business financial planning)\b/i,
    services: ["management-reporting", "fractional-cfo", "board-investor-reporting"],
  },
  {
    path: "/tools/bookkeeping-time",
    label: "Estimate the time you could save on bookkeeping",
    title: /\b(?:bookkeeping|xero|quickbooks|bank reconciliation|receipt capture|accounting workflow|digital record keeping|accounting software)\b/i,
    services: ["bookkeeping-xero"],
  },
  {
    path: "/tools/tax-savings",
    label: "Estimate the tax impact of business expenses",
    title: /\b(?:tax[ -]deductible expenses|business expenses|allowable expenses|company expenses|reduce corporation tax|tax savings?|expenses review)\b/i,
    services: ["statutory-accounts-tax"],
  },
];

export const publicToolPaths = ["/tools", ...links.map(({ path }) => path)];

/** @param {string} title */
export function articleTool(title) {
  if (/\bVAT\b/i.test(title)) return undefined;
  return links.find((tool) => tool.title.test(title));
}

/** @param {string} id */
export function serviceTool(id) {
  return links.find((tool) => tool.services.includes(id));
}
