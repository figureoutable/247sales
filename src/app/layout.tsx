import type { Metadata } from "next";
import localFont from "next/font/local";
import Script from "next/script";
import "./globals.css";
import { SeoAttribution } from "@/components/SeoAttribution";
import { LayoutWrapper } from "@/components/LayoutWrapper";
import { siteOpenGraph } from "@/lib/seo";

const dmSans = localFont({
  src: [
    { path: "./fonts/DMSans-Regular.woff", weight: "400", style: "normal" },
    { path: "./fonts/DMSans-Bold.woff", weight: "700", style: "normal" },
  ],
  variable: "--font-figures",
  display: "swap",
});

export const metadata: Metadata = {
  metadataBase: new URL("https://tryfigures.com"),
  title: {
    default: "Figures: Oddly Satisfying Accountants in Surrey & London",
    template: "%s | Figures",
  },
  description:
    "UK accounting and advisory for founders and small businesses. Plain English, a 48-hour reply promise for clients and transparent pricing. Surrey-based.",
  keywords: ["accounting", "advisory", "UK", "small business", "founders", "VAT", "payroll", "tax"],
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "any" }],
    apple: "/figures-icon.png",
  },
  openGraph: {
    ...siteOpenGraph,
    type: "website",
  },
  twitter: { card: "summary_large_image" },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={dmSans.variable}>
      <head>
        <Script
          strategy="beforeInteractive"
          type="text/javascript"
          charSet="UTF-8"
          src="https://cdn.cookie-script.com/s/eb65a2062c7ccdde1707b9f7ba62d907.js"
        />
      </head>
      <body className="min-h-screen flex flex-col antialiased">
        <noscript>
          <iframe
            src="https://www.googletagmanager.com/ns.html?id=GTM-KTHH2BS4"
            height="0"
            width="0"
            style={{ display: "none", visibility: "hidden" }}
          />
        </noscript>
        <SeoAttribution />
        <LayoutWrapper>{children}</LayoutWrapper>
        {/* Google Tag Manager: loads after the page is interactive so it does not slow the first paint */}
        <Script id="gtm" strategy="afterInteractive">{`(function(w,d,s,l,i){w[l]=w[l]||[];w[l].push({'gtm.start':
new Date().getTime(),event:'gtm.js'});var f=d.getElementsByTagName(s)[0],
j=d.createElement(s),dl=l!='dataLayer'?'&l='+l:'';j.async=true;j.src=
'https://www.googletagmanager.com/gtm.js?id='+i+dl;f.parentNode.insertBefore(j,f);
})(window,document,'script','dataLayer','GTM-KTHH2BS4');`}</Script>
      </body>
    </html>
  );
}
