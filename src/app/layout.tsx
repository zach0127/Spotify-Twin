import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import "./globals.css";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  title: "Find Your Spotify Twin",
  description: "Upload your two Wrapped twin slides and we'll help you find your music twin out there.",
  openGraph: {
    title: "Find Your Spotify Twin",
    description: "Your Spotify twin is out there. Let's go find them.",
  },
};

export const viewport: Viewport = { themeColor: "#000000", colorScheme: "dark" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={GeistSans.variable}>
      <body>
        <div className="glow-clip" aria-hidden><div className="glow" /></div>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
