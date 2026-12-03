// Données fictives de la démo de l'espace client. Tout reste dans le navigateur du visiteur.
import { STAGES, defaultCatalog, type Cart, type Item, type Unit } from "./platform";

export type Role = "client" | "equipe";
export type User = { id: string; role: Role; name: string; company: string; email: string; phone?: string; since?: string; notif?: { wa: boolean; mail: boolean } };
export type QuoteLine = { id: string; name: string; q: number; price: number; unit: Unit; from: boolean };
export type Quote = { id: string; client: string; date: string; status: "a_signer" | "signe" | "refuse"; signedAt?: string; signer?: string; lines: QuoteLine[]; project?: string };
export type Invoice = { id: string; client: string; quote?: string; label: string; amount: number; date: string; due: string; status: "payee" | "a_payer"; paidAt?: string; method?: string };
export type Deliverable = { id: string; name: string; date: string; status: "valide" | "a_valider" | "modifs"; note?: string };
export type Project = { id: string; client: string; name: string; offer: string; stage: number; start: string; eta: string; modsLeft: number; deliverables: Deliverable[]; events: { d: string; t: string }[] };
export type Sub = { id: string; client: string; item: string; since: string; status: "actif" | "resilie" };
export type Ticket = { id: string; client: string; subject: string; status: "ouvert" | "resolu"; date: string; msgs: { from: "client" | "equipe"; d: string; t: string }[] };
export type Lead = { id: string; name: string; company: string; phone: string; msg: string; date: string; status: "nouveau" | "contacte" | "converti"; source: string; total?: number };

export type DemoState = {
  v: 1;
  session: string | null;
  seq: Record<string, number>;
  catalog: Item[];
  users: User[];
  quotes: Quote[];
  invoices: Invoice[];
  projects: Project[];
  subs: Sub[];
  tickets: Ticket[];
  leads: Lead[];
};

export const iso = (d: Date) => d.toISOString().slice(0, 10);
export const today = () => iso(new Date());
export const addDays = (d: string, n: number) => {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return iso(x);
};
export const fdate = (d: string) => new Date(d).toLocaleDateString("fr-FR", { day: "numeric", month: "short", year: "numeric" });
export const initials = (n: string) => n.split(/\s+/).map((w) => w[0]).slice(0, 2).join("").toUpperCase();
export const pct = (p: Project) => Math.round((p.stage / (STAGES.length - 1)) * 100);

export function quoteTotals(q: Quote) {
  let once = 0;
  let month = 0;
  let from = false;
  q.lines.forEach((l) => {
    const t = l.price * l.q;
    if (l.unit === "mois") month += t;
    else once += t;
    if (l.from) from = true;
  });
  return { once, month, from, deposit: Math.round(once / 2) };
}

export function nextId(s: DemoState, p: string) {
  s.seq[p] = (s.seq[p] || 0) + 1;
  return `${p}-${new Date().getFullYear()}-${String(s.seq[p]).padStart(4, "0")}`;
}

export function linesFromCart(cart: Cart, catalog: Item[]): QuoteLine[] {
  return Object.entries(cart)
    .filter(([, q]) => q)
    .map(([id, q]) => {
      const it = catalog.find((x) => x.id === id)!;
      return { id, name: it.name, q, price: it.price, unit: it.unit, from: !!it.from };
    });
}

/** Jeu de données de départ, daté par rapport à aujourd'hui pour rester crédible. */
export function seed(): DemoState {
  const t = today();
  const d = (n: number) => addDays(t, n);
  const y = new Date().getFullYear();
  const catalog = defaultCatalog();
  const L = (id: string): QuoteLine => {
    const it = catalog.find((x) => x.id === id)!;
    return { id, name: it.name, q: 1, price: it.price, unit: it.unit, from: !!it.from };
  };
  const price = (id: string) => catalog.find((x) => x.id === id)!.price;
  return {
    v: 1,
    session: null,
    seq: { DEV: 41, FAC: 119, T: 105, L: 12, P: 3 },
    catalog,
    users: [
      { id: "c1", role: "client", name: "Aïcha Mbarga", company: "Le Fournil de Bonapriso", email: "aicha@exemple.cm", phone: "+237 6 90 00 00 01", since: d(-80), notif: { wa: true, mail: true } },
      { id: "c2", role: "client", name: "Paul Etoundi", company: "Hôtel Les Palmiers", email: "palmiers@exemple.cm", phone: "+237 6 90 00 00 02", since: d(-62) },
      { id: "c3", role: "client", name: "Sandrine Ndi", company: "Cabinet Ndi et associés", email: "ndi@exemple.cm", phone: "+237 6 90 00 00 03", since: d(-104) },
      { id: "e1", role: "equipe", name: "Équipe Euliorix", company: "Euliorix", email: "equipe@euliorix.com" },
    ],
    quotes: [
      { id: `DEV-${y}-0031`, client: "c1", date: d(-44), status: "signe", signedAt: d(-42), lines: [L("dynamique"), L("redaction"), L("maint")], project: "p1" },
      { id: `DEV-${y}-0041`, client: "c1", date: d(-2), status: "a_signer", lines: [L("logo"), L("supports")] },
      { id: `DEV-${y}-0035`, client: "c2", date: d(-29), status: "signe", signedAt: d(-27), lines: [L("ecommerce"), L("bilingue"), L("maint")], project: "p2" },
      { id: `DEV-${y}-0028`, client: "c3", date: d(-63), status: "signe", signedAt: d(-62), lines: [L("onepage"), L("domaine")], project: "p3" },
      { id: `DEV-${y}-0039`, client: "c2", date: d(-5), status: "a_signer", lines: [L("com")] },
    ],
    invoices: [
      { id: `FAC-${y}-0112`, client: "c1", quote: `DEV-${y}-0031`, label: "Acompte 50 % · Site dynamique", amount: (price("dynamique") + price("redaction")) / 2, date: d(-42), due: d(-35), status: "payee", paidAt: d(-41), method: "MTN MoMo" },
      { id: `FAC-${y}-0117`, client: "c1", label: "Maintenance et hébergement · mois dernier", amount: price("maint"), date: d(-32), due: d(-25), status: "payee", paidAt: d(-30), method: "Orange Money" },
      { id: `FAC-${y}-0119`, client: "c1", label: "Maintenance et hébergement · ce mois-ci", amount: price("maint"), date: d(-2), due: d(5), status: "a_payer" },
      { id: `FAC-${y}-0114`, client: "c2", quote: `DEV-${y}-0035`, label: "Acompte 50 % · E-commerce", amount: (price("ecommerce") + price("bilingue")) / 2, date: d(-27), due: d(-20), status: "payee", paidAt: d(-26), method: "Virement" },
      { id: `FAC-${y}-0108`, client: "c3", quote: `DEV-${y}-0028`, label: "Acompte 50 % · One Page", amount: (price("onepage") + price("domaine")) / 2, date: d(-62), due: d(-55), status: "payee", paidAt: d(-62), method: "Orange Money" },
      { id: `FAC-${y}-0118`, client: "c3", quote: `DEV-${y}-0028`, label: "Solde · One Page", amount: (price("onepage") + price("domaine")) / 2, date: d(-8), due: d(-1), status: "a_payer" },
    ],
    projects: [
      {
        id: "p1", client: "c1", name: "Site dynamique · Le Fournil de Bonapriso", offer: "dynamique", stage: 2, start: d(-41), eta: d(9), modsLeft: 1,
        deliverables: [
          { id: "d1", name: "Maquettes de la page d'accueil", date: d(-28), status: "valide" },
          { id: "d2", name: "Maquettes des pages Produits, Commander et Contact", date: d(-5), status: "a_valider" },
        ],
        events: [
          { d: d(-41), t: "Acompte reçu, le projet démarre" },
          { d: d(-36), t: "Cahier des charges validé" },
          { d: d(-28), t: "Maquettes de la page d'accueil validées" },
          { d: d(-21), t: "Première série de modifications faite" },
          { d: d(-15), t: "Début du développement" },
          { d: d(-5), t: "Nouvelles maquettes déposées pour validation" },
        ],
      },
      { id: "p2", client: "c2", name: "E-commerce · Hôtel Les Palmiers", offer: "ecommerce", stage: 1, start: d(-26), eta: d(16), modsLeft: 2, deliverables: [], events: [{ d: d(-26), t: "Acompte reçu, le projet démarre" }, { d: d(-18), t: "Cahier des charges validé" }] },
      { id: "p3", client: "c3", name: "One Page · Cabinet Ndi et associés", offer: "onepage", stage: 4, start: d(-62), eta: d(-54), modsLeft: 2, deliverables: [{ id: "d3", name: "Site complet, version de test", date: d(-13), status: "valide" }], events: [{ d: d(-62), t: "Acompte reçu, le projet démarre" }, { d: d(-8), t: "Site mis en ligne" }] },
    ],
    subs: [
      { id: "ABO-001", client: "c1", item: "maint", since: d(-32), status: "actif" },
      { id: "ABO-002", client: "c2", item: "maint", since: d(-26), status: "actif" },
    ],
    tickets: [
      { id: `T-${y}-0104`, client: "c1", subject: "Ajouter nos horaires du dimanche", status: "ouvert", date: d(-2), msgs: [
        { from: "client", d: d(-2), t: "Bonjour, pouvez-vous indiquer que nous ouvrons le dimanche de 7 h à 13 h ?" },
        { from: "equipe", d: d(-2), t: "Bonjour Aïcha, c'est noté. Vous le verrez dans la prochaine version de test." },
      ] },
      { id: `T-${y}-0098`, client: "c1", subject: "Accès à l'adresse e-mail pro", status: "resolu", date: d(-23), msgs: [
        { from: "client", d: d(-23), t: "Comment je me connecte à ma nouvelle adresse e-mail ?" },
        { from: "equipe", d: d(-23), t: "Nous vous avons envoyé le guide pas à pas sur WhatsApp. Bonne journée !" },
      ] },
    ],
    leads: [
      { id: `L-${y}-0012`, name: "Boris Fotso", company: "Fotso Immobilier", phone: "+237 6 77 00 00 12", msg: "Site vitrine avec des annonces de biens.", date: d(-1), status: "nouveau", source: "Formulaire" },
      { id: `L-${y}-0011`, name: "Mireille Abena", company: "MA Couture", phone: "+237 6 55 00 00 11", msg: "Boutique en ligne et logo.", date: d(-3), status: "contacte", source: "Simulateur", total: price("ecommerce") + price("logo") },
      { id: `L-${y}-0010`, name: "Kevin Tchami", company: "", phone: "+237 6 99 00 00 10", msg: "Application mobile de livraison.", date: d(-7), status: "converti", source: "WhatsApp" },
    ],
  };
}
