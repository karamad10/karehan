import type { Metadata } from "next";
import { Bricolage_Grotesque, Instrument_Sans } from "next/font/google";
import { NavigationProgress } from "@/components/NavigationProgress";
import "./globals.css";

// The website's type: Instrument Sans for text, Bricolage Grotesque for headings.
const sans = Instrument_Sans({ subsets: ["latin"], variable: "--font-sans", display: "swap" });
const display = Bricolage_Grotesque({ subsets: ["latin"], weight: ["500"], variable: "--font-display", display: "swap" });

export const metadata: Metadata = {
  title: "TalentSouq Admin",
  description: "TalentSouq team dashboard",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${sans.variable} ${display.variable}`}>
      <body>
        <NavigationProgress />
        {children}
      </body>
    </html>
  );
}
