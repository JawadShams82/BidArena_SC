import type { Metadata } from "next";
import { Exo_2, Figtree } from "next/font/google";
import type { ReactNode } from "react";
import "./globals.css";

// Next.js downloads these at build time and serves them from our own site.
const exo2 = Exo_2({
  subsets: ["latin"],
  style: ["normal", "italic"],
  variable: "--font-exo-2",
});
const figtree = Figtree({ subsets: ["latin"], variable: "--font-figtree" });

export const metadata: Metadata = {
  title: "BidArena_SC",
  description: "Live sports auction for Bangladeshi universities",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${exo2.variable} ${figtree.variable}`}>
      <body>{children}</body>
    </html>
  );
}
