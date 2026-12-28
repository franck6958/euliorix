// Lien entre le devis signé, le projet et ses factures (acompte puis solde). Côté serveur uniquement.
import { addDays, nextNumber, now, one, run, uid } from "./db";
import { notifyTeam, notifyUser } from "./notify";
import { quotePlan, type QuoteLine } from "./platform";

/** L'acompte de ce projet n'est pas encore entièrement reçu (seuls les paiements vérifiés comptent). */
export async function depositMissing(projectId: string) {
  const r = await one<{ amount: number; paid: number }>(
    `select i.amount, coalesce((select sum(p.amount) from payments p where p.invoice_id = i.id and p.status = 'verifie'), 0) as paid
     from invoices i join quotes q on q.id = i.quote_id where q.project_id = ? and i.kind = 'acompte'`,
    [projectId],
  );
  return Boolean(r && Number(r.paid) < Number(r.amount));
}

export type BalanceResult = "creee" | "existe" | "manuelle" | "aucune";

/**
 * Crée la facture de solde du devis signé de ce projet. Sans effet si elle existe déjà (index unique devis + type).
 * En automatique, si l'équipe a déjà fait une facture « Solde… » à la main pour ce client, on ne facture pas deux fois :
 * elle est prévenue et peut créer le solde depuis la page du projet.
 */
export async function createBalance(projectId: string, auto: boolean): Promise<BalanceResult> {
  const q = await one<{ id: string; number: string; client_id: string; lines: string; signed_at: string | null }>(
    "select id, number, client_id, lines, signed_at from quotes where project_id = ? and status = 'signe'",
    [projectId],
  );
  if (!q) return "aucune";
  const plan = quotePlan(JSON.parse(q.lines) as QuoteLine[]);
  if (plan.balance <= 0) return "aucune";
  if (await one("select id from invoices where quote_id = ? and kind = 'solde'", [q.id])) return "existe";
  if (auto) {
    const manual = await one<{ number: string }>(
      "select number from invoices where client_id = ? and quote_id is null and lower(label) like '%solde%' and created_at >= ? limit 1",
      [q.client_id, q.signed_at ?? ""],
    );
    if (manual) {
      await notifyTeam("factures", `Solde du devis ${q.number} à vérifier`, `La facture ${manual.number}, faite à la main, semble déjà couvrir ce solde. Sinon, créez-le depuis la page du projet.`, `projet:${projectId}`);
      return "manuelle";
    }
  }
  const number = await nextNumber("FAC");
  const label = `Solde · ${plan.main} (devis ${q.number})`;
  const r = await run(
    "insert or ignore into invoices(id, number, client_id, quote_id, kind, label, amount, due, created_at) values (?,?,?,?,'solde',?,?,?,?)",
    [uid(), number, q.client_id, q.id, label, plan.balance, addDays(7), now()],
  );
  if (!r.rowsAffected) return "existe";
  await notifyUser(q.client_id, "factures", `Facture ${number} disponible`, label, "factures");
  return "creee";
}
