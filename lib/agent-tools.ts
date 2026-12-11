// Outils proposés aux assistants IA, partagés par le serveur MCP (/mcp), la carte du serveur
// (/.well-known/mcp/server-card.json) et les outils WebMCP enregistrés dans le navigateur.
// Tous en lecture seule : ils renvoient la version Markdown d'une page publique.
import type { MarkdownPage } from "./markdown";

export const MCP_SERVER = {
  name: "euliorix",
  title: "Euliorix",
  version: "1.0.0",
  protocolVersion: "2025-06-18",
  instructions:
    "Informations publiques d'Euliorix, agence de création de sites web et d'applications au Cameroun : services, offres et tarifs en FCFA, réalisations, équipe et contact. Les devis se demandent sur https://euliorix.com/contact.",
} as const;

export type AgentTool = { name: string; title: string; description: string; page: MarkdownPage };

export const AGENT_TOOLS: AgentTool[] = [
  { name: "get_overview", title: "Présentation d'Euliorix", page: "/", description: "Résumé d'Euliorix : activité, services, toutes les offres avec prix et délais, réalisations et questions fréquentes." },
  { name: "get_services", title: "Services", page: "/services", description: "Détail des services d'Euliorix (analyse, sites web, applications web et mobiles, design, sécurité, communication, vidéosurveillance) et méthode de travail." },
  { name: "get_offers", title: "Offres et tarifs", page: "/offres", description: "Toutes les formules avec prix en FCFA, délais et contenu, autres services, conditions de paiement et FAQ." },
  { name: "get_portfolio", title: "Réalisations", page: "/realisations", description: "Projets réalisés par Euliorix, avec type de projet, description et lien vers le site." },
  { name: "get_about", title: "À propos", page: "/a-propos", description: "Le fondateur, les valeurs, les engagements et les chiffres clés d'Euliorix." },
  { name: "get_contact", title: "Contact", page: "/contact", description: "Téléphone, WhatsApp, e-mail, horaires de réponse et comment demander un devis gratuit." },
];

/** Adresse Markdown d'une page : « / » → « /index.md », « /offres » → « /offres.md ». */
export const markdownUrl = (page: string) => `${page === "/" ? "/index" : page}.md`;

export const EMPTY_INPUT_SCHEMA = { type: "object", properties: {}, additionalProperties: false } as const;
