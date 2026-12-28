export type Expense = {
  id: number;
  name: string;
  amount: string;
  period: "monthly" | "annual";
};

export const initialExpenses: Expense[] = [
  { id: 0, name: "Rent / mortgage", amount: "", period: "monthly" },
  { id: 1, name: "Council tax", amount: "", period: "annual" },
  { id: 2, name: "Electricity", amount: "", period: "monthly" },
  { id: 3, name: "Gas", amount: "", period: "monthly" },
  { id: 4, name: "Internet", amount: "", period: "monthly" },
];

// Accept common UK currency formats, including pasted amounts. Blank lines are optional.
function annualPence({ amount, period }: Expense): number | null {
  if (!amount.trim()) return 0;
  const raw = amount.trim().replace(/^£\s*/, "");
  if (!/^(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d{0,2})?|\.\d{1,2})$/.test(raw)) return null;

  const [pounds, fraction = ""] = raw.replaceAll(",", "").split(".");
  const pence = Number(pounds) * 100 + Number(fraction.padEnd(2, "0"));
  const annual = period === "monthly" ? pence * 12 : pence;
  return Number.isSafeInteger(annual) ? annual : null;
}

export function homeExpenses(bedrooms: number, expenses: Expense[]) {
  const rooms = bedrooms + 2; // Kitchen and living room
  const rows = expenses.map(expense => {
    const annual = annualPence(expense);
    return { ...expense, annual, share: annual === null ? null : Math.round(annual / rooms) };
  });
  const total = rows.reduce((sum, row) => sum + (row.annual ?? 0), 0);
  const valid = Number.isSafeInteger(total) && rows.every(row => row.annual !== null);

  // Divide the household total once so rounded line items never accumulate in the result.
  return {
    rooms, rows, valid,
    annual: valid ? total : null,
    share: valid ? Math.round(total / rooms) : null,
    monthly: valid ? Math.round(total / (rooms * 12)) : null,
  };
}
