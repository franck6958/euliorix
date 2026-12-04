import type { MetadataRoute } from "next";
import { site } from "@/lib/data";

// Moteurs classiques et moteurs IA (ChatGPT, Claude, Perplexity, Gemini…) sont accueillis : être cité par eux amène des clients.
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/*?paiement=", "/*?recu="] }],
    sitemap: `${site.url}/sitemap.xml`,
    host: site.url,
  };
}
