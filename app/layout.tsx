import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";
import { AudioProvider } from "@/components/AudioProvider";
import { PlayerContainer } from "@/components/PlayerContainer";

// Display + UI typefaces (Design System v0.2 §3.1).
// Self-hosted (Fontsource woff2, latin subset; licenses alongside in app/fonts)
// so builds never depend on fetching from Google Fonts.
const barlow = localFont({
  src: [
    { path: "./fonts/barlow-condensed-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/barlow-condensed-latin-600-normal.woff2", weight: "600", style: "normal" },
    { path: "./fonts/barlow-condensed-latin-700-normal.woff2", weight: "700", style: "normal" },
  ],
  variable: "--font-display",
  display: "swap",
});

const inter = localFont({
  src: [
    { path: "./fonts/inter-latin-400-normal.woff2", weight: "400", style: "normal" },
    { path: "./fonts/inter-latin-500-normal.woff2", weight: "500", style: "normal" },
    { path: "./fonts/inter-latin-600-normal.woff2", weight: "600", style: "normal" },
  ],
  variable: "--font-ui",
  display: "swap",
});

// Metadata icon/manifest URLs are plain strings, so Next doesn't add the basePath.
const BASE = process.env.NEXT_PUBLIC_BASE_PATH ?? '';

export const metadata: Metadata = {
  title: "Dead Today",
  description:
    "On this day in Grateful Dead history — explore concerts from the Internet Archive.",
  openGraph: {
    title: "Dead Today",
    description:
      "On this day in Grateful Dead history — explore concerts from the Internet Archive.",
    url: "https://www.toddames.com/dead-today/",
    siteName: "Dead Today",
    images: [
      {
        url: "https://dead-today-build.vercel.app/dead-today/dead-today-og.png",
        width: 1200,
        height: 630,
        alt: "Dead Today - Grateful Dead Concert Archive",
      },
    ],
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "Dead Today",
    description:
      "On this day in Grateful Dead history — explore concerts from the Internet Archive.",
    images: ["https://dead-today-build.vercel.app/dead-today/dead-today-og.png"],
  },
  icons: {
    icon: [
      { url: `${BASE}/favicon.ico`, sizes: '32x32' },
      { url: `${BASE}/favicon.svg`, type: 'image/svg+xml' },
    ],
    apple: [
      { url: `${BASE}/apple-touch-icon.png`, sizes: '180x180' },
    ],
  },
  manifest: `${BASE}/manifest.json`,
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={`${barlow.variable} ${inter.variable}`}>
      <head>
        <meta name="apple-mobile-web-app-capable" content="yes" />
        <meta name="apple-mobile-web-app-status-bar-style" content="black-translucent" />
        <meta name="apple-mobile-web-app-title" content="Dead Today" />
        <meta name="theme-color" content="#1A1A1A" />
      </head>
      <body>
        <AudioProvider>
          {children}
          <PlayerContainer />
        </AudioProvider>
      </body>
    </html>
  );
}
