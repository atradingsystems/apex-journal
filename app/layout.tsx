import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Apex Journal — Track Every Trade",
  description: "The futures trade journal built for ICT traders. Auto-sync from Tradovate, P&L calendar, win rate analytics.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
