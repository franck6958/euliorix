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
  // Adresses anglaises courantes, cherchées par les robots et les assistants IA.
  async redirects() {
    return [
      { source: "/about", destination: "/a-propos", permanent: true },
      { source: "/legal", destination: "/mentions-legales", permanent: true },
      { source: "/privacy", destination: "/confidentialite", permanent: true },
    ];
  },
  // /apropos sert la page « À propos » sans redirection (adresse courte utilisée dans le pied de page). La page déclare /a-propos comme adresse canonique (pas de contenu dupliqué).
  async rewrites() {
    return [{ source: "/apropos", destination: "/a-propos" }];
  },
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
      // En-têtes Link (RFC 8288) : indiquent aux assistants IA la version Markdown de chaque page,
      // le résumé /llms.txt et la carte du serveur MCP.
      {
        source: "/",
        headers: [
          {
            key: "Link",
            value: [
              '</index.md>; rel="alternate"; type="text/markdown"',
              '</llms.txt>; rel="describedby"; type="text/plain"',
              '</.well-known/mcp/server-card.json>; rel="service-desc"; type="application/json"',
              '</a-propos>; rel="about"',
            ].join(", "),
          },
        ],
      },
      ...["/services", "/offres", "/realisations", "/a-propos", "/contact"].map((page) => ({
        source: page,
        headers: [
          { key: "Link", value: `<${page}.md>; rel="alternate"; type="text/markdown", </llms.txt>; rel="describedby"; type="text/plain"` },
        ],
      })),
      {
        // Les réponses de l'API contiennent des données personnelles : jamais en cache.
        source: "/api/(.*)",
        headers: [{ key: "Cache-Control", value: "no-store, max-age=0" }],
      },
    ];
  },
};

export default nextConfig;
