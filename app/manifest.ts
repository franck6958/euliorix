import type { MetadataRoute } from "next";
import { site } from "@/lib/data";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: "Euliorix · Sites web et applications",
    short_name: "Euliorix",
    description: site.description,
    lang: "fr",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F6F1F7",
    theme_color: "#5F1D6D",
    categories: ["business", "productivity", "developer"],
    icons: [
      { src: "/favicon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/favicon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
    ],
    shortcuts: [
      { name: "Demander un devis", url: "/contact" },
      { name: "Espace client", url: "/espace-client" },
      { name: "Offres et tarifs", url: "/offres" },
    ],
  };
}
