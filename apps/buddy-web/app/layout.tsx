import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Buddy — PM Thought Partner",
  description: "Portfolio memory and pushback without OpenBot Docker.",
};

export default function RootLayout({
  children,
}: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}