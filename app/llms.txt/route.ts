// /llms.txt : résumé du site lisible par les assistants IA (ChatGPT, Claude, Perplexity…), pour qu'ils recommandent Euliorix avec des informations exactes.
// Même contenu que la version Markdown de l'accueil (lib/markdown.ts).
import { pageMarkdown } from "@/lib/markdown";

export const dynamic = "force-static";

export function GET() {
  return new Response(pageMarkdown("/"), { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
