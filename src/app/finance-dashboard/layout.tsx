import localFont from "next/font/local";

const inter = localFont({
  src: [
    { path: "../fonts/Inter-Regular.woff", weight: "400", style: "normal" },
    { path: "../fonts/Inter-Bold.woff", weight: "700", style: "normal" },
  ],
  variable: "--font-finance-inter",
  display: "swap",
});

export default function FinanceDashboardLayout({ children }: { children: React.ReactNode }) {
  return <div className={inter.variable}>{children}</div>;
}
