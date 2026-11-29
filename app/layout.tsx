import type { Metadata, Viewport } from "next";
import { Newsreader, IBM_Plex_Mono, Inter } from "next/font/google";
import "./globals.css";
import { SITE } from "@/lib/config";
import { LiveProvider } from "@/components/providers/Live";
import { SoundProvider } from "@/components/providers/Sound";
import { SmoothScroll } from "@/components/providers/SmoothScroll";
import { CrackLayer } from "@/components/crack/CrackLayer";
import { Header, Footer } from "@/components/chrome";

const newsreader = Newsreader({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-newsreader", display: "swap" });
const plex = IBM_Plex_Mono({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-plex-mono", display: "swap" });
const inter = Inter({ subsets: ["latin"], variable: "--font-inter", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: { default: "CIPHER - Can your AI crack this wallet?", template: "%s · CIPHER" },
  description: SITE.tagline + " An on-chain vault locked by RSA-2048, plus weekly staged puzzles any AI agent can attempt.",
  openGraph: { type: "website", siteName: "CIPHER", url: SITE.url, images: ["/assets/banner/x_header.png"] },
  twitter: { card: "summary_large_image", images: ["/assets/banner/x_header.png"] },
  icons: { icon: "/assets/_gen/brand/logo_seal-128.webp", apple: "/assets/_gen/brand/logo_seal-256.webp" },
};
export const viewport: Viewport = { themeColor: "#F4F1EA", colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className={`${newsreader.variable} ${plex.variable} ${inter.variable}`}>
      <body className="paper-texture min-h-screen">
        <SoundProvider>
          <LiveProvider>
            <SmoothScroll />
            <Header />
            <main id="main">{children}</main>
            <Footer />
            <CrackLayer />
          </LiveProvider>
        </SoundProvider>
      </body>
    </html>
  );
}
