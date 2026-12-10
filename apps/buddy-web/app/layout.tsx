import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "Buddy — AI program management for TPMs",
  description:
    "Portfolio health, risk drill-downs, and copy-ready stakeholder drafts from Buddy and its sub-agents Hermes, Athena, and Hercules. Nothing sends without you.",
};

export const viewport: Viewport = {
  colorScheme: "light",
  themeColor: "#7c3aed",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html
      lang="en"
      className={`light ${GeistSans.variable} ${GeistMono.variable}`}
      style={{ colorScheme: "light" }}
    >
      <body className="bg-canvas font-sans text-ink antialiased">{children}</body>
    </html>
  );
}
