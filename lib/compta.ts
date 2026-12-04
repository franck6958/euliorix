// Comptabilité : catégories et moyens de paiement, partagés entre le serveur et l'espace équipe.

export const INCOME_CATS = [
  "Paiement client",
  "Prestation hors plateforme",
  "Apport personnel",
  "Prêt reçu",
  "Subvention / aide",
  "Remboursement reçu",
  "Autre entrée",
] as const;

export const EXPENSE_CATS = [
  "Salaires et primes",
  "Sous-traitance / freelances",
  "Loyer et bureau",
  "Électricité et eau",
  "Internet et téléphone",
  "Hébergement et domaines",
  "Logiciels et abonnements",
  "Matériel informatique",
  "Publicité et marketing",
  "Transport et déplacements",
  "Impôts et taxes",
  "Frais bancaires / Mobile Money",
  "Remboursement de prêt",
  "Retrait personnel",
  "Autre dépense",
] as const;

/** Où se trouve l'argent : chaque opération passe par un de ces comptes. */
export const ACCOUNTS = ["Espèces", "Orange Money", "MTN MoMo", "Banque"] as const;

/** Range un moyen de paiement client (« Carte Visa / Mastercard », « Virement »…) dans un des comptes. */
export function accountOf(method: string | null | undefined): (typeof ACCOUNTS)[number] {
  const m = String(method || "").toLowerCase();
  if (m.includes("orange")) return "Orange Money";
  if (m.includes("mtn") || m.includes("momo")) return "MTN MoMo";
  if (m.includes("esp")) return "Espèces";
  return "Banque";
}

export type LedgerKind = "entree" | "sortie";
export const isCategory = (kind: LedgerKind, c: string) =>
  (kind === "entree" ? (INCOME_CATS as readonly string[]) : (EXPENSE_CATS as readonly string[])).includes(c);
