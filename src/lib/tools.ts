// Shared by the interactive preview and the server. Only submit answers to the API.
export type ToolSlug = "tax-savings" | "financial-health" | "accountant-fees" | "cash-flow" | "bookkeeping-time"
export type Answers = Record<string, number>
export type Field = {
  key: string
  label: string
  unit: "gbp" | "hours" | "percent" | "number" | "choice"
  min: number
  max: number
  step: number
  initial: number
  help?: string
  options?: string[]
}
export type Tool = {
  slug: ToolSlug
  title: string
  description: string
  short: string
  fields: Field[]
  service: string
  servicePath: string
  note: string
}
export type Result = {
  value: string
  label: string
  summary: string
  metrics: { label: string; value: string }[]
  actions: string[]
  questions: string[]
  series?: { label: string; value: number }[]
}

function money(key: string, label: string, initial: number, help?: string, min = 0): Field {
  return { key, label, initial, help, unit: "gbp", min, max: 100_000_000, step: 0.01 }
}
function choice(key: string, label: string, initial: number, options: string[]): Field {
  return { key, label, initial, options, unit: "choice", min: 0, max: options.length - 1, step: 1 }
}

export const tools: Tool[] = [
  {
    slug: "tax-savings",
    title: "Tax savings assessment",
    short: "Tax savings",
    description: "Found business costs missing from your records? See how much they could change this year’s tax bill.",
    fields: [
      money("monthly", "Missing costs per month", 125, "For example, business subscriptions you paid for personally."),
      money("once", "Other missing costs this year", 450, "Include one-off costs only once. Leave out anything already claimed."),
      money("profit", "Estimated taxable profit", 36000, "Use annual profit before these costs. Enter zero for a loss."),
      { key: "rate", label: "Tax rate to model", initial: 20, unit: "percent", min: 0, max: 100, step: 0.01,
        help: "Choose a rate to test. The example rate is illustrative." },
    ],
    service: "Statutory accounts & tax",
    servicePath: "/services/statutory-accounts-tax",
    note: "Assumes all costs qualify and one rate applies, capped at the profit entered. Excludes VAT, National Insurance, rate changes and loss relief. Check eligibility and rates with your accountant before filing.",
  },
  {
    slug: "financial-health",
    title: "Financial health score",
    short: "Financial health",
    description: "Check four signs of financial health and see which part of your business to look at first.",
    fields: [
      choice("buffer", "How long could cash cover your bills without sales?", 1,
        ["Under 1 month", "1 to under 3 months", "3+ months"]),
      choice("profitability", "How many of the last 3 months were profitable?", 2,
        ["None", "1 or 2", "All 3"]),
      choice("invoices", "How late is your most overdue customer invoice?", 0,
        ["Over 30 days", "1 to 30 days", "None overdue"]),
      choice("records", "How far behind are your bank reconciliations?", 1,
        ["2+ months", "1 month", "Up to date"]),
    ],
    service: "Fractional CFO",
    servicePath: "/services/fractional-cfo",
    note: "Each check scores 0, 1 or 2 points in the order shown. We scale the total out of eight to 100 and round to the nearest whole number. This is a Figures self-assessment for planning purposes only.",
  },
  {
    slug: "accountant-fees",
    title: "Accountant fee comparison",
    short: "Accountant fees",
    description: "Compare two quotes over a full year, including the extras that can make a lower monthly fee cost more.",
    fields: [
      money("current", "Current monthly fee", 175),
      money("currentExtras", "Current annual extras", 480, "Add any separate charges for payroll, year-end work or software."),
      money("alternative", "Alternative monthly fee", 200, "Enter a quote you’ve received or a price you want to test."),
      money("alternativeExtras", "Alternative annual extras", 0),
      money("setup", "One-off switching costs", 100, "Include any setup, handover or exit fees."),
    ],
    service: "Statutory accounts & tax",
    servicePath: "/services/statutory-accounts-tax",
    note: "Use the same VAT basis for both quotes. Assumes 12 months of fees, the same services and no future price increases. Example fees are for comparison only.",
  },
  {
    slug: "cash-flow",
    title: "Cash flow forecast",
    short: "Cash flow",
    description: "Find your lowest month-end balance and see what happens when a big bill lands.",
    fields: [
      money("opening", "Cash in the bank today", 12500, "Use a negative balance if you’re overdrawn.", -100_000_000),
      money("receipts", "Cash in each month", 18500, "Use the payments you expect to receive, regardless of invoice date."),
      money("payments", "Cash out each month", 16750, "Include regular bills, wages and repayments."),
      money("extra", "One-off bill", 8000, "For example, a tax payment. Leave it out of regular bills."),
      choice("when", "When is that bill due?", 1, ["Month 1", "Month 2", "Month 3"]),
    ],
    service: "Cash flow management",
    servicePath: "/services/cash-flow-management",
    note: "Each month starts with the previous closing balance. We add regular receipts and subtract regular payments, with the extra bill paid once. Actual cash can dip lower between month ends.",
  },
  {
    slug: "bookkeeping-time",
    title: "Bookkeeping time calculator",
    short: "Bookkeeping time",
    description: "See how many hours you could get back each year and what they could be worth after bookkeeping fees.",
    fields: [
      { key: "hours", label: "Hours spent each month", initial: 12, min: 0, max: 744, unit: "hours", step: 0.25,
        help: "Include receipts, invoices and matching bank transactions." },
      { key: "retained", label: "Hours you’d still spend each month", initial: 2, min: 0, max: 744, unit: "hours", step: 0.25,
        help: "Allow time for approvals, questions and checking the figures." },
      money("hourly", "Value of an hour of your time", 50, "Use the value of work you could realistically do instead."),
      money("fee", "Extra monthly bookkeeping fee", 180, "Enter the additional cost of handing over the work."),
    ],
    service: "Bookkeeping & Xero",
    servicePath: "/services/bookkeeping-xero",
    note: "Assumes the same hours and fee for 12 months. The value of the time depends on how you use it. Handing over the work does not guarantee extra income.",
  },
]

export const getTool = (slug: string): Tool | undefined => tools.find(tool => tool.slug === slug)

const whole = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP", maximumFractionDigits: 0 })
const fractional = new Intl.NumberFormat("en-GB", { style: "currency", currency: "GBP" })
export function formatGBP(pounds: number): string {
  return (Number.isInteger(pounds) ? whole : fractional).format(pounds)
}

// Keep money in whole pennies until display, including the comparison and forecast.
const pence = (value: number) => Math.round(value * 100)
const gbp = (pennies: number) => formatGBP(pennies / 100)
const hoursText = (hours: number) => `${hours.toLocaleString("en-GB")} ${hours === 1 ? "hour" : "hours"}`

function tax({ monthly, once, profit, rate }: Answers): Result {
  const repeat = pence(monthly) * 12
  const total = repeat + pence(once)
  const offset = Math.min(total, pence(profit))
  const basisPoints = Math.round(rate * 100)
  const reduction = Math.round(offset * basisPoints / 10_000)
  return {
    value: gbp(reduction),
    label: "Possible tax reduction this year",
    summary: offset < total
      ? `Of the ${gbp(total)} you’ve identified, this illustration only applies ${rate}% to the ${gbp(offset)} of profit available.`
      : `If all ${gbp(total)} of costs qualify, the effect on tax at your chosen rate of ${rate}% would be ${gbp(reduction)}.`,
    metrics: [
      { label: "Recurring costs over 12 months", value: gbp(repeat) },
      { label: "Total costs to check", value: gbp(total) },
      { label: "Profit after qualifying costs", value: gbp(pence(profit) - offset) },
    ],
    actions: [
      monthly ? `Match the ${gbp(repeat)} of recurring costs against 12 months of statements to catch gaps or duplicates.`
        : "Check for work subscriptions paid from a personal card before closing your books.",
      once ? `Find the invoices behind the ${formatGBP(once)} of one-off costs and note the business purpose of each.`
        : "Compare your receipts folder with the ledger to spot any payments missing from your records.",
      offset < total ? `Flag the remaining ${gbp(total - offset)} for review with your accountant before assuming any further relief.`
        : `Ask your accountant to check which costs qualify and whether ${rate}% is appropriate for your situation.`,
    ],
    questions: [
      "Which expenses did you pay for outside the business account?",
      "How do you separate personal and business use on shared bills?",
      offset < total ? "Are there any losses from earlier years to consider?" : "What changes in profit do you expect before year end?",
    ],
  }
}

const healthChecks = [
  {
    key: "buffer", label: "Cash cover",
    actions: ["List the next four weeks of bills and mark any you can’t cover from the bank balance.",
      "Work out how much more cash would cover one extra month of essential bills.",
      "Check whether your cash reserve would still cover three months after your next large payment."],
    question: "Which payment would be hardest to cover if sales stopped for a month?",
  },
  {
    key: "profitability", label: "Profitable months",
    actions: ["Compare the last three months of sales and direct costs to find which jobs lose money.",
      "Compare costs in a profitable month with a loss-making or break-even month to find what changed.",
      "Check whether one large customer accounts for most of your profit."],
    question: "Which product or service contributes most after direct costs?",
  },
  {
    key: "invoices", label: "Late invoices",
    actions: ["Contact the customer with the oldest overdue invoice and agree a payment date.",
      "Send reminders for overdue invoices and ask whether any are being disputed.",
      "Check payment terms before taking on your next large order."],
    question: "Which customers have the biggest effect on when cash arrives?",
  },
  {
    key: "records", label: "Bank reconciliations",
    actions: ["Start with the oldest unreconciled statement and list the missing receipts.",
      "Set aside time this week to match last month’s transactions to the bank statement.",
      "Choose a date each month to compare your reconciled figures with your budget."],
    question: "How soon after month end can you see figures you trust?",
  },
]
function health(answers: Answers): Result {
  const checks = healthChecks.map(check => ({ ...check, points: answers[check.key] }))
  const score = Math.round(checks.reduce((sum, check) => sum + check.points, 0) / 8 * 100)
  const priorities = [...checks].sort((a, b) => a.points - b.points).slice(0, 3)
  const gaps = checks.filter(check => check.points < 2).length
  return {
    value: `${score}/100`,
    label: "Financial health score",
    summary: gaps
      ? `You have ${gaps === 1 ? "one area" : `${gaps} areas`} to review. Start with ${priorities[0].label.toLowerCase()}.`
      : "You scored full marks on all four checks. Try putting your cash reserve to the test before committing to new costs.",
    metrics: checks.map(({ label, points }) => ({ label, value: `${points}/2` })),
    actions: priorities.map(check => check.actions[check.points]),
    questions: priorities.map(check => check.question),
  }
}

function fees({ current, currentExtras, alternative, alternativeExtras, setup }: Answers): Result {
  const today = pence(current) * 12 + pence(currentExtras)
  const recurring = pence(alternative) * 12 + pence(alternativeExtras)
  const firstYear = recurring + pence(setup)
  const difference = today - firstYear
  const ongoing = today - recurring
  return {
    value: gbp(Math.abs(difference)),
    label: difference > 0 ? "First-year saving" : difference < 0 ? "Extra cost in year one" : "First-year difference",
    summary: `The alternative costs ${gbp(firstYear)} in year one. After that, the annual cost would be ${ongoing === 0 ? "the same as today" : `${gbp(Math.abs(ongoing))} ${ongoing > 0 ? "less" : "more"} than today`}.`,
    metrics: [
      { label: "Current annual cost", value: gbp(today) },
      { label: "Alternative in year one", value: gbp(firstYear) },
      { label: "Alternative from year two", value: gbp(recurring) },
    ],
    actions: [
      currentExtras || alternativeExtras ? "Check the past year’s invoices for ad hoc charges and compare them with the new quote."
        : "Confirm whether year-end accounts, payroll changes and software are included in both monthly fees.",
      setup ? `Get written confirmation of the ${formatGBP(setup)} switching cost and check for an overlap in billing.`
        : "Check whether the handover is free and whether the current contract has a notice period.",
      difference < 0 ? `List what you’d get for the extra ${gbp(-difference)} in year one and decide which benefits you’d use.`
        : "Check that the alternative includes the same support and response times before you decide.",
    ],
    questions: [
      "What do you currently pay for outside your monthly package?",
      "Which part of your accounts still takes up your own time?",
      difference > 0 ? "Which services would you want to keep if you switched?" : "What extra support would make switching worthwhile?",
    ],
  }
}

function cash({ opening, receipts, payments, extra, when }: Answers): Result {
  const regular = pence(receipts) - pence(payments)
  const balances = [0, 1, 2].map(i => pence(opening) + regular * (i + 1) - (i >= when ? pence(extra) : 0))
  const low = Math.min(...balances)
  const firstLow = balances.indexOf(low) + 1
  const firstDeficit = balances.findIndex(value => value < 0) + 1
  const series = balances.map((value, i) => ({ label: `Month ${i + 1}`, value: value / 100 }))
  return {
    value: gbp(low),
    label: "Lowest month-end balance",
    summary: balances.every(balance => balance === low)
      ? `You’d finish all three months with the same balance of ${gbp(low)}.`
      : `Your ${low < 0 ? "largest shortfall" : "lowest closing balance"} comes in month ${firstLow}. You’d finish month 3 with ${gbp(balances[2])}.`,
    metrics: series.map(({ label, value }) => ({ label, value: formatGBP(value) })),
    series,
    actions: [
      low < 0 ? `Map payments by week before month ${firstDeficit} and identify how to cover the largest month-end gap of ${gbp(-low)}.`
        : `Check the payment dates in month ${firstLow} to see whether your balance could dip below ${gbp(low)} before receipts arrive.`,
      extra ? `Confirm the due date for the ${formatGBP(extra)} bill in month ${when + 1} and mark it in the bank calendar.`
        : "Check for any one-off tax, insurance or equipment payments due in the next three months.",
      regular < 0 ? `Identify which costs or receipts could close the recurring gap of ${gbp(-regular)} a month.`
        : receipts ? "Move the largest expected customer payment back by a week to test your buffer."
        : "Check for any regular cash receipts or payments missing from the forecast.",
    ],
    questions: [
      "Which customers tend to pay later than expected?",
      extra ? "How much flexibility do you have on the timing of the one-off payment?" : "Are there any annual bills missing from the forecast?",
      low <= 0 ? "What options are available if a payment slips?" : "What minimum bank balance would you like to keep?",
    ],
  }
}

function time({ hours, retained, hourly, fee }: Answers): Result {
  if (retained > hours) throw new Error("Hours kept can’t exceed the hours you currently spend.")
  const released = hours - retained
  const value = Math.round(released * 12 * pence(hourly))
  const cost = pence(fee) * 12
  const net = value - cost
  return {
    value: hoursText(released * 12),
    label: "Time back each year",
    summary: `You’d free up ${hoursText(released)} a month. ${net < 0 ? `The fee would exceed the time value by ${gbp(-net)} a year.` : net > 0 ? `After fees, that time could be worth ${gbp(net)} a year.` : "The estimated time value and fee balance out."}`,
    metrics: [
      { label: "Annual value of time", value: gbp(value) },
      { label: "Annual extra fee", value: gbp(cost) },
      { label: "Annual value after fees", value: gbp(net) },
    ],
    actions: [
      released ? `Identify ${hoursText(released)} of repeat tasks each month you could hand over first.`
        : "Track how much time you actually spend matching receipts, sending invoices and checking payments.",
      retained ? `Block ${hoursText(retained)} each month for approvals and questions from your bookkeeper.`
        : "Check who will approve payments and answer questions if you expect to spend no time on the books.",
      net < 0 ? "Compare a smaller package with automating just the most repetitive task."
        : "Trial the new routine for a month and compare time saved with your estimate.",
    ],
    questions: [
      "Which bookkeeping task interrupts your week most often?",
      "Which payments and decisions would you want to keep control of?",
      released ? "What would you use the time for?" : "Could a change in your software reduce the amount of manual work?",
    ],
  }
}

const calculators: Record<ToolSlug, (answers: Answers) => Result> = {
  "tax-savings": tax,
  "financial-health": health,
  "accountant-fees": fees,
  "cash-flow": cash,
  "bookkeeping-time": time,
}

export function calculate(slug: ToolSlug, answers: Answers): Result {
  const tool = getTool(slug)
  if (!tool) throw new Error("Choose one of the available tools.")
  if (!answers || typeof answers !== "object" || Array.isArray(answers)
    || Object.keys(answers).length !== tool.fields.length) {
    throw new Error("Please complete all the fields for this tool.")
  }
  for (const field of tool.fields) {
    const value = answers[field.key]
    if (!Object.hasOwn(answers, field.key) || !Number.isFinite(value)) {
      throw new Error(`Enter a value for “${field.label}”.`)
    }
    const scaled = Math.round(value * 100)
    if (value < field.min || value > field.max || scaled / 100 !== value || scaled % Math.round(field.step * 100) !== 0) {
      if (field.unit === "choice") throw new Error(`Choose an option for “${field.label}”`)
      const display = field.unit === "gbp" ? formatGBP : (n: number) => n.toLocaleString("en-GB")
      const precision = field.unit === "hours" ? " in quarter hours" : " with up to two decimal places"
      throw new Error(`Enter “${field.label}” between ${display(field.min)} and ${display(field.max)}${precision}.`)
    }
  }
  return calculators[slug](answers)
}
