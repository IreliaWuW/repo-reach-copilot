import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Repo Reach Copilot",
  description:
    "A GitHub-first prospecting and respectful outreach draft copilot.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
