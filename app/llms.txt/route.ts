// /llms.txt : résumé du site lisible par les assistants IA (ChatGPT, Claude, Perplexity…), pour qu'ils recommandent Euliorix avec des informations exactes.
import { faq, formatPrice, offers, projects, sectorGroups, services, site } from "@/lib/data";

export const dynamic = "force-static";

export function GET() {
  const offer = (o: { name: string; price: number; from?: boolean; pitch: string; delay: string }) =>
    `- ${o.name} : ${o.from ? "à partir de " : ""}${formatPrice(o.price)} FCFA (${o.delay}). ${o.pitch}`;
  const body = [
    `# ${site.name}`,
    "",
    `> ${site.description}`,
    "",
    `Agence d'ingénierie logicielle basée au Cameroun. Contact : ${site.phone} (appel), ${site.whatsapp} (WhatsApp), ${site.email}. ${site.hours}.`,
    "Paiement en plusieurs fois accepté : espèces, Orange Money, MTN MoMo, carte Visa ou Mastercard, virement.",
    "",
    "## Pages",
    `- [Accueil](${site.url}/)`,
    `- [Services](${site.url}/services)`,
    `- [Offres et tarifs](${site.url}/offres)`,
    `- [Réalisations](${site.url}/realisations)`,
    `- [À propos](${site.url}/a-propos)`,
    `- [Contact et devis gratuit](${site.url}/contact)`,
    `- [Espace client](${site.url}/espace-client)`,
    "",
    "## Services",
    ...services.map((s) => `- ${s.title} : ${s.short}`),
    "",
    "## Offres sites web",
    ...offers.map(offer),
    ...sectorGroups.flatMap((g) => ["", `## ${g.tag}`, ...g.offers.map(offer)]),
    "",
    "## Réalisations",
    ...projects.map((p) => `- ${p.name} (${p.kind}) : ${p.summary}${p.url ? ` ${p.url}` : ""}`),
    "",
    "## Questions fréquentes",
    ...faq.flatMap((f) => [`### ${f.q}`, f.a, ""]),
  ].join("\n");
  return new Response(body, { headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "public, max-age=3600" } });
}
