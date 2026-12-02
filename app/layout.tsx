import type { Metadata } from "next";
import "./globals.css";
import { Toaster } from "sonner";
import { Providers } from "@/components/providers";
import { Geist, Geist_Mono } from "next/font/google";

const geist = Geist({ subsets: ["latin"], variable: "--font-geist" });
const geistMono = Geist_Mono({ subsets: ["latin"], variable: "--font-geist-mono" });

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
    <html lang="en" className={`${geist.variable} ${geistMono.variable}`} suppressHydrationWarning>
      <body className="min-h-screen bg-page font-sans text-fg antialiased">
        <Providers>
          {children}
          <Toaster
            position="bottom-right"
            toastOptions={{
              style: {
                background: '#232325',
                border: '1px solid rgb(237 237 237 / 0.14)',
                color: '#ededed',
                fontFamily: 'var(--font-geist)',
              },
            }}
          />
        </Providers>
      </body>
    </html>
  );
}
