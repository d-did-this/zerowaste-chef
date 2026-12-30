import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { Analytics } from "@vercel/analytics/next";
import { SpeedInsights } from "@vercel/speed-insights/next";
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
  metadataBase: new URL("https://cincai.vercel.app"),
  title: "CincAI Chef — Cook Smarter, Waste Nothing",
  description:
    "Scan your fridge with AI, cook 250+ authentic Malaysian recipes with what you have, and shop only what's missing. Free, no download needed.",
  openGraph: {
    title: "CincAI Chef — Cook Smarter, Waste Nothing",
    description:
      "Scan your fridge with AI, cook 250+ authentic Malaysian recipes with what you have, and shop only what's missing.",
    url: "https://cincai.vercel.app",
    siteName: "CincAI Chef",
    images: [{ url: "/icons/icon-512.png", width: 512, height: 512, alt: "CincAI Chef" }],
    type: "website",
  },
  twitter: {
    card: "summary",
    title: "CincAI Chef — Cook Smarter, Waste Nothing",
    description:
      "Scan your fridge with AI, cook 250+ authentic Malaysian recipes with what you have, and shop only what's missing.",
    images: ["/icons/icon-512.png"],
  },
  manifest: "/manifest.json",
  appleWebApp: {
    capable: true,
    statusBarStyle: "black-translucent",
    title: "CincAI Chef",
  },
  icons: {
    icon: [
      { url: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { url: "/icons/icon-512.png", sizes: "512x512", type: "image/png" },
    ],
    apple: "/icons/icon-192.png",
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: "cover",
  themeColor: "#004730",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <meta name="mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-touch-fullscreen" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link
          href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap"
          rel="stylesheet"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Material+Symbols+Outlined:wght,FILL@100..700,0..1&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="min-h-full flex flex-col bg-[#E0E5EC] text-[#3D4852] select-none font-['Plus_Jakarta_Sans',sans-serif]">
        {children}
        <Analytics />
        <SpeedInsights />
      </body>
    </html>
  );
}
