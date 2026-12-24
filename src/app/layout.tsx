import type { Metadata } from "next";
import Link from "next/link";
import type { PropsWithChildren } from "react";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Haenko",
  description: "Private, evidence-backed job-ad evaluation assistant",
};

export default function RootLayout({ children }: PropsWithChildren) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable}`}>
      <body>
        <header className="site-header">
          <Link className="site-brand" href="/">Haenko</Link>
          <nav aria-label="Main navigation">
            <Link href="/analyze">Analyze</Link>
            <Link href="/applications">Applications</Link>
            <Link href="/profile">Profile</Link>
          </nav>
        </header>
        {children}
      </body>
    </html>
  );
}
