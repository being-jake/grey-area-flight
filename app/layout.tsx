import type { Metadata } from "next";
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
  metadataBase: new URL("https://d32po7vxasx8lz.cloudfront.net"),
  title: "grey area flight — a game by jake",
  description: "a tiny 3d flappy game about surviving binary opinions and collecting nuance.",
  openGraph: {
    title: "grey area flight",
    description: "fly between two bad takes. try not to become content.",
    type: "website",
    images: [{ url: "/og.png", width: 1536, height: 1024, alt: "grey area flight" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "grey area flight",
    description: "a tiny crisis by jake.",
    images: ["/og.png"],
  },
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body className={`${geistSans.variable} ${geistMono.variable}`}>{children}</body>
    </html>
  );
}
