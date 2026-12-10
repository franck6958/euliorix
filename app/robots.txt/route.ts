// /robots.txt écrit à la main (le format MetadataRoute.Robots de Next.js ne permet pas la ligne Content-Signal).
// Moteurs classiques et moteurs IA (ChatGPT, Claude, Perplexity, Gemini…) sont accueillis : être cité par eux amène des clients.
// Content-Signal (https://contentsignals.org) : indexation et réponses des assistants IA autorisées, entraînement des modèles refusé.
import { site } from "@/lib/data";

export const dynamic = "force-static";

export function GET() {
  const body = [
    "User-Agent: *",
    "Content-Signal: search=yes, ai-input=yes, ai-train=no",
    "Allow: /",
    "Disallow: /api/",
    "Disallow: /*?paiement=",
    "Disallow: /*?recu=",
    "",
    `Host: ${site.url}`,
    `Sitemap: ${site.url}/sitemap.xml`,
    "",
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
