import type { Metadata } from "next";
import "./globals.css";
import { Providers } from "@/components/providers";
// Self-hosted Geist: no request to Google Fonts at build or run time (faster, private, works offline and in Docker)
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";

export const metadata: Metadata = {
  title: {
    default: "CreatorFlow AI — YouTube Creator Command Center",
    template: "%s | CreatorFlow AI",
  },
  description:
    "A workspace for YouTube creators. Read what your viewers ask for in the comments, then plan, script, schedule and stream the videos that answer it.",
  keywords: [
    "YouTube creator tools",
    "AI content planning",
    "audience intelligence",
    "YouTube analytics",
    "content calendar",
    "livestream management",
  ],
  authors: [{ name: "CreatorFlow AI" }],
  openGraph: {
    type: "website",
    locale: "en_US",
    url: process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000",
    siteName: "CreatorFlow AI",
    title: "CreatorFlow AI — YouTube Creator Command Center",
    description: "Turn what your viewers ask for into your next videos.",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <body className="min-h-screen bg-page font-sans text-fg antialiased">
        <Providers>
          {children}
        </Providers>
      </body>
    </html>
  );
}
