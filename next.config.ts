import type { NextConfig } from "next";

// Politique de contenu volontairement sans restriction sur les scripts (Next.js et Cloudflare Turnstile
// en ont besoin) : elle bloque l'affichage du site dans un cadre étranger, les plugins,
// la balise <base> injectée et l'envoi de formulaires vers un autre site.
const csp = [
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "object-src 'none'",
  "form-action 'self'",
  "upgrade-insecure-requests",
].join("; ");

const nextConfig: NextConfig = {
  images: { formats: ["image/avif", "image/webp"] },
  // Ne pas annoncer la technologie du serveur (en-tête « X-Powered-By: Next.js »).
  poweredByHeader: false,
  // Pas de cartes du code source envoyées aux navigateurs en production (c'est la valeur par défaut, rendue explicite).
  productionBrowserSourceMaps: false,
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
          { key: "Content-Security-Policy", value: csp },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin-allow-popups" },
        ],
      },
      {
        // Les réponses de l'API contiennent des données personnelles : jamais en cache.
        source: "/api/(.*)",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
      },
    ];
  },
};

export default nextConfig;
