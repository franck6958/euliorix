import type { Metadata, Viewport } from "next";
import { Sora, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { CookieBanner } from "@/components/CookieBanner";
import { site } from "@/lib/data";
import { keywords, siteGraph } from "@/lib/seo";
import { JsonLd } from "@/components/JsonLd";
import { WebMcpTools } from "@/components/WebMcpTools";
import { Snow } from "@/components/Snow";
import { Tracker } from "@/components/Tracker";

const sora = Sora({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-sora", display: "swap" });
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-jetbrains", display: "swap" });

// Codes de validation Google Search Console et Bing Webmaster Tools (à mettre dans les variables d'environnement).
const verification: Metadata["verification"] = {
  ...(process.env.GOOGLE_SITE_VERIFICATION ? { google: process.env.GOOGLE_SITE_VERIFICATION } : {}),
  ...(process.env.BING_SITE_VERIFICATION ? { other: { "msvalidate.01": process.env.BING_SITE_VERIFICATION } } : {}),
};

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: "Euliorix · Création de sites web et d'applications au Cameroun", template: "%s · Euliorix" },
  description: site.description,
  applicationName: "Euliorix",
  keywords,
  authors: [{ name: "Euliorix", url: site.url }],
  creator: "Euliorix",
  publisher: "Euliorix",
  category: "technology",
  formatDetection: { telephone: true, email: true, address: false },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: site.url,
    siteName: "Euliorix",
    title: `Euliorix · ${site.tagline}`,
    description: site.description,
  },
  twitter: { card: "summary_large_image", title: `Euliorix · ${site.tagline}`, description: site.description },
  alternates: { canonical: "/", languages: { "fr-FR": "/", "x-default": "/" } },
  appleWebApp: { capable: true, title: "Euliorix", statusBarStyle: "black-translucent" },
  verification,
  other: { "geo.region": "CM", "geo.placename": "Cameroun" },
};

export const viewport: Viewport = { themeColor: "#5F1D6D", width: "device-width", initialScale: 1, colorScheme: "light" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning className={`${sora.variable} ${inter.variable} ${mono.variable}`}>
      <body suppressHydrationWarning>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
        <JsonLd data={siteGraph()} />
        <Header />
        {/* Décor violet et orange, fixe derrière toutes les pages */}
        <div aria-hidden className="es-fond"><div className="es-decor"><i /><i /><i /></div></div>
        <main id="contenu" className="verre es-site">{children}</main>
        <Footer />
        <WhatsAppButton />
        <CookieBanner />
        <WebMcpTools />
        <Snow />
        <Tracker />
      </body>
    </html>
  );
}
