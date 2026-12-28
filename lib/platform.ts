// Catalogue du simulateur de prix et de l'espace client (démo).
// Les trois formules reprennent les prix de `offers` : un seul endroit à modifier.
import { formatPrice, offers, sectorGroups } from "./data";

export type Unit = "fixe" | "mois" | "page";
export type CatId = "web" | "metier" | "gestion" | "app" | "design" | "secu" | "suivi";

export type Item = {
  id: string;
  cat: CatId;
  name: string;
  desc: string;
  price: number;
  unit: Unit;
  base?: boolean;
  reco?: boolean;
  from?: boolean;
  qty?: boolean;
  delay?: string;
  days?: number;
  features?: string[];
  /** Prix indicatif, à confirmer avant de l'afficher comme ferme. */
  toConfirm?: boolean;
};

export type Cart = Record<string, number>;

export const CATS: { id: CatId; name: string; exclusive?: boolean; hint: string }[] = [
  { id: "web", name: "Sites web", exclusive: true, hint: "Choisissez une formule, puis ajoutez les options utiles." },
  { id: "metier", name: "Sites métier", exclusive: true, hint: "Un site pensé pour votre secteur. Il remplace une formule de l'onglet Sites web." },
  { id: "gestion", name: "Applications de gestion", hint: "Logiciels prêts à adapter : le prix final est fixé après l'analyse, sur devis gratuit." },
  { id: "app", name: "Applications", hint: "Projets sur mesure : le prix final est fixé après l'analyse, sur devis gratuit." },
  { id: "design", name: "Design graphique", hint: "Une identité cohérente, avec des fichiers prêts pour le web et l'impression." },
  { id: "secu", name: "Sécurité", hint: "Audit, correction des failles et recommandations expliquées simplement." },
  { id: "suivi", name: "Suivi et communication", hint: "Services mensuels, sans engagement." },
];

export const STAGES = ["Cadrage", "Maquettes", "Développement", "Recette", "Mise en ligne", "Suivi"];

const baseMeta: Record<string, { id: string; days: number }> = {
  "One Page": { id: "onepage", days: 7 },
  "Site dynamique": { id: "dynamique", days: 21 },
  "E-commerce": { id: "ecommerce", days: 42 },
};

export function defaultCatalog(): Item[] {
  const bases: Item[] = offers.map((o) => ({
    id: baseMeta[o.name]?.id ?? o.name.toLowerCase().replace(/\W+/g, "-"),
    cat: "web",
    base: true,
    reco: o.featured,
    name: o.name,
    desc: o.pitch,
    price: o.price,
    unit: "fixe",
    delay: o.delay.replace(/^~\s*/, ""),
    days: baseMeta[o.name]?.days ?? 21,
    features: o.features,
  }));
  const weeks = (delay: string) => Number(delay.match(/(\d+)\s*semaines/)?.[1] ?? 3) * 7;
  const sectors: Item[] = sectorGroups.flatMap((g) =>
    g.offers.map((o) => ({
      id: o.name.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/\W+/g, "-"),
      cat: g.id,
      base: g.id === "metier",
      name: o.name,
      desc: o.pitch,
      price: o.price,
      unit: "fixe" as const,
      from: o.from,
      delay: o.delay.replace(/^~\s*/, ""),
      days: weeks(o.delay),
      features: o.features,
    })),
  );
  return [
    ...bases,
    ...sectors,
    { id: "page", cat: "web", name: "Page supplémentaire", desc: "Au-delà des pages prévues dans la formule", price: 10000, unit: "page", qty: true, toConfirm: true },
    { id: "redaction", cat: "web", name: "Rédaction des textes", desc: "Nous écrivons les textes de vos pages", price: 25000, unit: "fixe", toConfirm: true },
    { id: "bilingue", cat: "web", name: "Version bilingue (français / anglais)", desc: "Toutes les pages traduites, avec un choix de langue", price: 40000, unit: "fixe", toConfirm: true },
    { id: "domaine", cat: "web", name: "Nom de domaine .com (1re année)", desc: "Nous l'achetons et le configurons pour vous", price: 10000, unit: "fixe", toConfirm: true },
    { id: "analyse", cat: "app", name: "Analyse et conception", desc: "Écoute du besoin, cahier des charges, maquettes", price: 40000, unit: "fixe", from: true, days: 14 },
    { id: "appweb", cat: "app", name: "Application web sur mesure", desc: "Conception et développement selon votre besoin", price: 500000, unit: "fixe", from: true, days: 60 },
    { id: "appmobile", cat: "app", name: "Application mobile (Android et iOS)", desc: "Conception, développement et publication sur les stores", price: 600000, unit: "fixe", from: true, days: 75 },
    { id: "logo", cat: "design", name: "Logo et identité visuelle", desc: "Logo, couleurs, typographies, petite charte", price: 50000, unit: "fixe", from: true, days: 10 },
    { id: "supports", cat: "design", name: "Supports de communication", desc: "Cartes de visite, flyer, 5 visuels pour les réseaux sociaux", price: 30000, unit: "fixe", from: true, days: 7, toConfirm: true },
    { id: "audit", cat: "secu", name: "Sécurisation d'une application", desc: "Audit, correction des failles, recommandations", price: 75000, unit: "fixe", from: true, days: 10 },
    { id: "com", cat: "suivi", name: "Communication digitale", desc: "Création et animation de vos réseaux sociaux, bilan chaque mois", price: 60000, unit: "mois" },
    { id: "maint", cat: "suivi", name: "Maintenance et hébergement", desc: "Mises à jour, sauvegardes, assistance", price: 10000, unit: "mois" },
    { id: "formation", cat: "suivi", name: "Formation supplémentaire (1 h)", desc: "Prise en main de votre site ou de votre application", price: 10000, unit: "fixe", toConfirm: true },
  ];
}

export const fcfa = (n: number) => `${formatPrice(Math.round(n))} FCFA`;
export const unitLabel = (u: Unit) => (u === "mois" ? "/ mois" : u === "page" ? "/ page" : "");

export function calc(cart: Cart, catalog: Item[]) {
  const lines: { it: Item; q: number; t: number }[] = [];
  let once = 0;
  let month = 0;
  let from = false;
  let days = 0;
  for (const [id, q] of Object.entries(cart)) {
    const it = catalog.find((x) => x.id === id);
    if (!it || !q) continue;
    const t = it.price * q;
    lines.push({ it, q, t });
    if (it.unit === "mois") month += t;
    else once += t;
    if (it.from) from = true;
    days = Math.max(days, it.days ?? 0);
  }
  return { lines, once, month, from, days, deposit: Math.round(once / 2) };
}

/** Récapitulatif en texte, pour le formulaire de devis ou WhatsApp. */
export function cartSummary(cart: Cart, catalog: Item[]) {
  const r = calc(cart, catalog);
  const rows = r.lines.map(({ it, q, t }) => `- ${it.name}${q > 1 ? ` × ${q}` : ""} : ${it.from ? "à partir de " : ""}${fcfa(t)}${it.unit === "mois" ? " / mois" : ""}`);
  return [
    "Bonjour, j'ai composé mon projet sur votre site :",
    ...rows,
    `Total${r.from ? " estimé, à partir de" : ""} : ${fcfa(r.once)}${r.month ? ` + ${fcfa(r.month)} / mois` : ""}`,
    "",
    "Pouvez-vous me faire un devis ?",
  ].join("\n");
}

/** Lignes de devis enregistrées en base (le prix est figé au moment du devis). */
export type QuoteLine = { id: string; name: string; q: number; price: number; unit: Unit; from: boolean; base: boolean; days: number };
export function quoteLines(cart: Cart, catalog: Item[]): QuoteLine[] {
  return Object.entries(cart)
    .filter(([, q]) => q)
    .flatMap(([id, q]) => {
      const it = catalog.find((x) => x.id === id);
      return it ? [{ id, name: it.name, q, price: it.price, unit: it.unit, from: !!it.from, base: !!it.base, days: it.days ?? 0 }] : [];
    });
}
/** Durée de validité d'un devis, à partir de son envoi au client. */
export const QUOTE_VALID_DAYS = 30;
export const quoteDeadline = (q: { sent_at?: string | null; created_at: string }) => new Date(Date.parse(q.sent_at || q.created_at) + QUOTE_VALID_DAYS * 864e5).toISOString();
export const quoteExpired = (q: { status: string; sent_at?: string | null; created_at: string }) => q.status === "a_signer" && quoteDeadline(q) < new Date().toISOString();

/** Ce qu'un devis signé déclenche : acompte (moitié + 1er mois d'abonnement), solde, délai et prestation principale. */
export function quotePlan(lines: { name?: string; price: number; q: number; unit: Unit; base?: boolean; days?: number }[]) {
  const { once, month, deposit } = linesTotals(lines);
  const work = lines.filter((l) => l.unit !== "mois");
  const main = (work.find((l) => l.base) ?? work[0])?.name ?? "";
  // Les options sans délai propre (0) n'allongent pas celui de la prestation principale.
  const days = Math.max(0, ...work.map((l) => Number(l.days) || 0)) || 14;
  return { once, month, main, days, first: deposit + month, balance: once - deposit };
}
/** Abonnement contenu dans un devis : libellé et montant par mois (null s'il n'y en a pas). */
export function quoteSubscription(lines: { name: string; price: number; q: number; unit: Unit }[]) {
  const monthly = lines.filter((l) => l.unit === "mois" && l.price * l.q > 0);
  if (!monthly.length) return null;
  return { label: monthly.map((l) => l.name + (l.q > 1 ? ` × ${l.q}` : "")).join(" + ").slice(0, 150), amount: linesTotals(monthly).month };
}
/** Même jour le mois suivant ; le dernier jour du mois s'il est plus court (31 janvier, 28 février, 31 mars…). */
export function nextMonth(iso: string, anchorDay = Number(iso.slice(8, 10))) {
  const [y, m] = iso.split("-").map(Number);
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(y, m, Math.min(anchorDay, last))).toISOString().slice(0, 10);
}
export function linesTotals(lines: { price: number; q: number; unit: Unit; from?: boolean }[]) {
  let once = 0;
  let month = 0;
  let from = false;
  for (const l of lines) {
    const t = l.price * l.q;
    if (l.unit === "mois") month += t;
    else once += t;
    if (l.from) from = true;
  }
  return { once, month, from, deposit: Math.floor(once / 2) };
}
