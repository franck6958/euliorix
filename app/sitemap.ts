import type { MetadataRoute } from "next";
import { site } from "@/lib/data";

export default function sitemap(): MetadataRoute.Sitemap {
  const pages = ["", "/services", "/offres", "/realisations", "/a-propos", "/espace-client", "/contact", "/mentions-legales", "/confidentialite", "/cookies"];
  return pages.map((p) => ({
    url: `${site.url}${p}`,
    lastModified: new Date(),
    changeFrequency: p === "" || p === "/realisations" ? "weekly" : "monthly",
    priority: p === "" ? 1 : p.startsWith("/mentions") || p === "/confidentialite" || p === "/cookies" ? 0.3 : 0.8,
  }));
}
