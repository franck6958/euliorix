import type { Metadata, Viewport } from "next";
import { Sora, Inter, JetBrains_Mono } from "next/font/google";
import "./globals.css";
import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { CookieBanner } from "@/components/CookieBanner";
import { site } from "@/lib/data";

const sora = Sora({ subsets: ["latin"], weight: ["600", "700", "800"], variable: "--font-sora", display: "swap" });
const inter = Inter({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-inter", display: "swap" });
const mono = JetBrains_Mono({ subsets: ["latin"], weight: ["400", "500", "700"], variable: "--font-jetbrains", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(site.url),
  title: { default: `Euliorix · ${site.tagline} Sites web et applications`, template: "%s · Euliorix" },
  description: site.description,
  keywords: ["création de site web", "développeur d'application", "application mobile", "site e-commerce", "Cameroun", "Euliorix"],
  openGraph: {
    type: "website",
    locale: "fr_FR",
    url: site.url,
    siteName: "Euliorix",
    title: `Euliorix · ${site.tagline}`,
    description: site.description,
  },
  twitter: { card: "summary_large_image" },
  alternates: { canonical: "/" },
};

export const viewport: Viewport = { themeColor: "#5F1D6D" };

const jsonLd = {
  "@context": "https://schema.org",
  "@type": "ProfessionalService",
  name: "Euliorix",
  slogan: site.tagline,
  url: site.url,
  email: site.email,
  telephone: site.phone,
  logo: `${site.url}/logo-euliorix-site.png`,
  address: { "@type": "PostalAddress", addressCountry: "CM" },
  areaServed: "CM",
  priceRange: "80 000 – 600 000 FCFA",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fr" suppressHydrationWarning className={`${sora.variable} ${inter.variable} ${mono.variable}`}>
      <body>
        <script dangerouslySetInnerHTML={{ __html: "document.documentElement.classList.add('js')" }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
        <Header />
        <main id="contenu">{children}</main>
        <Footer />
        <WhatsAppButton />
        <CookieBanner />
      </body>
    </html>
  );
}
