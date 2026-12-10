// Version Markdown des pages publiques, servie aux assistants IA qui la demandent (en-tête « Accept: text/markdown »
// ou adresse en « .md »). Beaucoup moins de texte à lire que le HTML, donc des réponses plus justes et moins chères.
import {
  commitments,
  faq,
  formatPrice,
  founder,
  goodToKnow,
  offers,
  otherServices,
  payment,
  projects,
  sectorGroups,
  services,
  site,
  stats,
  steps,
  values,
  type Offer,
} from "./data";

/** Pages qui ont une version Markdown (chemin HTML → générateur). */
export const MARKDOWN_PAGES = ["/", "/services", "/offres", "/realisations", "/a-propos", "/contact"] as const;
export type MarkdownPage = (typeof MARKDOWN_PAGES)[number];

const price = (o: { price: number; from?: boolean }) => `${o.from ? "à partir de " : ""}${formatPrice(o.price)} FCFA`;
const offerLine = (o: Offer) => `- **${o.name}** : ${price(o)} (${o.delay}). ${o.pitch}`;
const contactBlock = () => [
  "## Contact",
  `- Téléphone (appel) : ${site.phone}`,
  `- WhatsApp : ${site.whatsapp} (https://wa.me/${site.whatsappRaw})`,
  `- E-mail : ${site.email}`,
  `- Formulaire de devis gratuit : ${site.url}/contact`,
  `- ${site.hours}.`,
];

function home(): string {
  return [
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
    `- [Mentions légales](${site.url}/mentions-legales)`,
    `- [Politique de confidentialité](${site.url}/confidentialite)`,
    "",
    "Chaque page existe aussi en Markdown : ajoutez « .md » à son adresse (ex. " + `${site.url}/offres.md` + ") ou envoyez l'en-tête « Accept: text/markdown ».",
    "",
    "## Services",
    ...services.map((s) => `- ${s.title} : ${s.short}`),
    "",
    "## Offres sites web",
    ...offers.map(offerLine),
    ...sectorGroups.flatMap((g) => ["", `## ${g.tag}`, ...g.offers.map(offerLine)]),
    "",
    "## Réalisations",
    ...projects.map((p) => `- ${p.name} (${p.kind}) : ${p.summary}${p.url ? ` ${p.url}` : ""}`),
    "",
    "## Questions fréquentes",
    ...faq.flatMap((f) => [`### ${f.q}`, f.a, ""]),
  ].join("\n");
}

function servicesPage(): string {
  return [
    "# Services Euliorix",
    "",
    ...services.flatMap((s) => [
      `## ${s.title}`,
      "",
      s.short,
      "",
      s.what,
      "",
      `**Pour qui :** ${s.forWho}`,
      "",
      ...s.benefits.map((b) => `- ${b}`),
      ...(s.example ? ["", `*Exemple :* ${s.example}`] : []),
      "",
    ]),
    "## Comment nous travaillons",
    ...steps.map((st, i) => `${i + 1}. **${st.title}** : ${st.text}`),
    "",
    ...contactBlock(),
  ].join("\n");
}

function offersPage(): string {
  const detail = (o: Offer) => [`### ${o.name} : ${price(o)}`, `Délai : ${o.delay}. ${o.pitch}`, "", ...o.features.map((f) => `- ${f}`), ""];
  return [
    "# Offres et tarifs Euliorix",
    "",
    "Prix en francs CFA (XAF).",
    "",
    "## Sites web",
    "",
    ...offers.flatMap(detail),
    ...sectorGroups.flatMap((g) => [`## ${g.tag}`, "", g.intro, "", ...g.offers.flatMap(detail)]),
    "## Autres services",
    ...otherServices.map((o) => `- **${o.name}** (${o.content}) : ${o.price}`),
    "",
    "## Paiement",
    ...payment.map((p) => `- ${p}`),
    "",
    "## Bon à savoir",
    ...goodToKnow.map((p) => `- ${p}`),
    "",
    "## Questions fréquentes",
    ...faq.flatMap((f) => [`### ${f.q}`, f.a, ""]),
    ...contactBlock(),
  ].join("\n");
}

function projectsPage(): string {
  return [
    "# Réalisations Euliorix",
    "",
    ...projects.flatMap((p) => [`## ${p.name}`, `*${p.kind}*`, "", p.summary, ...(p.url ? ["", `Site : ${p.url}`] : []), ""]),
    ...contactBlock(),
  ].join("\n");
}

function aboutPage(): string {
  return [
    "# À propos d'Euliorix",
    "",
    `> ${site.tagline} ${site.description}`,
    "",
    `## Le fondateur : ${founder.name}, ${founder.role}`,
    "",
    ...founder.message.flatMap((m) => [m, ""]),
    "## Nos valeurs",
    ...values.map((v) => `- **${v.title}** : ${v.text} ${v.story}`),
    "",
    "## Nos engagements",
    ...commitments.map((c) => `- **${c.title}** : ${c.text}`),
    "",
    "## En chiffres",
    ...stats.map((s) => `- ${s.value} ${s.label}`),
    "",
    ...contactBlock(),
  ].join("\n");
}

function contactPage(): string {
  return [
    "# Contact et devis gratuit",
    "",
    ...contactBlock().slice(1),
    "",
    "Pour demander un devis, remplissez le formulaire en ligne (3 courtes étapes : type de projet, description, coordonnées).",
    `Un lien peut pré-remplir la description : ${site.url}/contact?projet=<votre texte> ou ${site.url}/contact?offre=<nom de la formule>.`,
    "L'envoi final se fait par la personne elle-même (vérification anti-robot).",
  ].join("\n");
}

const GENERATORS: Record<MarkdownPage, () => string> = {
  "/": home,
  "/services": servicesPage,
  "/offres": offersPage,
  "/realisations": projectsPage,
  "/a-propos": aboutPage,
  "/contact": contactPage,
};

export const isMarkdownPage = (p: string): p is MarkdownPage => (MARKDOWN_PAGES as readonly string[]).includes(p);

export function pageMarkdown(path: MarkdownPage): string {
  return GENERATORS[path]() + "\n";
}
