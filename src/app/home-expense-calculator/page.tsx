import type { Metadata } from "next";
import { HomeExpenseCalculator } from "@/components/HomeExpenseCalculator";

export const metadata: Metadata = {
  title: "Working From Home Tax Calculator (UK)",
  description:
    "Estimate the monthly and annual cost of one room in your home. Enter your household bills, print a breakdown and discuss it with a Figures accountant.",
  alternates: { canonical: "/home-expense-calculator" },
};

export default function HomeExpenseCalculatorPage() {
  return <HomeExpenseCalculator />;
}
