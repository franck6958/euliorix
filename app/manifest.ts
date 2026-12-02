import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Euliorix",
    short_name: "Euliorix",
    description: "Du code qui prend vie.",
    start_url: "/",
    display: "standalone",
    background_color: "#F6F1F7",
    theme_color: "#5F1D6D",
    icons: [
      { src: "/favicon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/favicon-512.png", sizes: "512x512", type: "image/png" },
    ],
  };
}
