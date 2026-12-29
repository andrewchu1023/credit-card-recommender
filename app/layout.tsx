import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";

export const metadata: Metadata = {
  title: "Card Picker: find the credit card that fits you",
  description: "Answer 6 quick questions and get your top 3 from 80 real US credit cards.",
};
export const viewport: Viewport = { themeColor: "#dcebe4" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
