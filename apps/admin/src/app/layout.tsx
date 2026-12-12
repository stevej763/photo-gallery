import type { Metadata } from "next";
import { Fraunces, Space_Grotesk } from "next/font/google";
import "./globals.css";
import { ADMIN_TITLE } from "@/lib/site";

// Fraunces only in the wordmark; Space Grotesk for everything else.
const fraunces = Fraunces({ subsets: ["latin"], variable: "--font-fraunces", weight: ["400"] });
const spaceGrotesk = Space_Grotesk({ subsets: ["latin"], variable: "--font-space-grotesk", weight: ["400", "500", "600"] });

export const metadata: Metadata = { title: ADMIN_TITLE, robots: { index: false, follow: false } };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`${fraunces.variable} ${spaceGrotesk.variable}`}>
      <body className="min-h-screen">{children}</body>
    </html>
  );
}
