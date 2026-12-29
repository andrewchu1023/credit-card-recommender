import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/schibsted-grotesk";
import "./globals.css";

export const metadata: Metadata = {
  title: "Card Picker: find the credit card that fits you",
  description: "Answer 6 quick questions and see which of 80 real US credit cards fit you best.",
};
export const viewport: Viewport = { themeColor: "#dcebe4" };

export default function Layout({ children }: { children: ReactNode }) {
  return <html lang="en"><body>{children}</body></html>;
}
