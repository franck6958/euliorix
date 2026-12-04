import type { MetadataRoute } from "next";
import { projects, site } from "@/lib/data";

// Date de la dernière mise à jour du contenu : à avancer quand les textes ou les prix changent.
const UPDATED = new Date("2026-12-04");

export default function sitemap(): MetadataRoute.Sitemap {
  const page = (path: string, priority: number, changeFrequency: "weekly" | "monthly" | "yearly", images?: string[]) => ({
    url: `${site.url}${path}`,
    lastModified: UPDATED,
    changeFrequency,
    priority,
    ...(images ? { images } : {}),
  });
  return [
    page("", 1, "weekly", [`${site.url}/opengraph-image`]),
    page("/offres", 0.9, "weekly"),
    page("/services", 0.9, "monthly"),
    page("/realisations", 0.8, "weekly", projects.map((p) => `${site.url}${p.image}`)),
    page("/contact", 0.8, "monthly"),
    page("/a-propos", 0.7, "monthly", [`${site.url}/fondateur.jpg`]),
    page("/espace-client", 0.6, "monthly"),
    page("/mentions-legales", 0.2, "yearly"),
    page("/confidentialite", 0.2, "yearly"),
    page("/cookies", 0.2, "yearly"),
  ];
}
