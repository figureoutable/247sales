// A single recurring change to the sample company's monthly cash surplus.
// These figures never enter lead forms, analytics or calendar URLs.
export const scenarios = [
  { name: "New hire", label: "Total monthly cost", initial: 3500, direction: -1,
    question: "When would the new hire start bringing in revenue?" },
  { name: "New client", label: "Monthly cash after costs", initial: 2000, direction: 1,
    question: "How long after invoicing would the client pay you?" },
  { name: "Cut costs", label: "Monthly savings", initial: 750, direction: 1,
    question: "Which costs could you reduce without losing sales?" },
] as const;

export const startingCash = 30000;
export const monthlySurplus = 2000;
export function projectCash(change: number) {
  const balances = Array.from({ length: 7 }, (_, i) => startingCash + (monthlySurplus + change) * i);
  const baseline = startingCash + 6 * monthlySurplus;
  return { balances, baseline, closing: balances[6], difference: balances[6] - baseline };
}
