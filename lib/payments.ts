// Paiements des factures : en ligne (NotchPay : Orange Money, MTN MoMo, carte) ou par dépôt (transfert, virement).
// Côté serveur uniquement. Une facture peut être réglée en plusieurs fois ; seuls les paiements vérifiés comptent.
// Seul le client crée un paiement : l'équipe ne fait que confirmer (argent reçu) ou refuser (rien reçu) un dépôt signalé.
import { all, nextNumber, now, one, run, uid } from "./db";
import { notifyUser } from "./notify";

const API = "https://api.notchpay.co";

/** Moyens proposés au client pour payer en ligne. */
export const ONLINE_METHODS = ["Orange Money", "MTN MoMo", "Carte Visa / Mastercard"] as const;
/** Dépôts que le client peut signaler : ils laissent une référence de transaction que l'équipe retrouve dans ses relevés. */
export const DEPOSIT_METHODS = ["Orange Money", "MTN MoMo", "Virement"] as const;
/** Montant minimal d'un paiement, en FCFA. */
export const MIN_PAYMENT = 100;

export class PayError extends Error {}

export const notchpayEnabled = () => Boolean(process.env.NOTCHPAY_PUBLIC_KEY);

type InvoiceRow = { id: string; number: string; client_id: string; label: string; amount: number; status: string };

/** Total déjà payé (paiements vérifiés) et reste à payer d'une facture. */
export async function balance(invoiceId: string) {
  const inv = await one<InvoiceRow>("select id, number, client_id, label, amount, status from invoices where id = ?", [invoiceId]);
  if (!inv) throw new PayError("Facture introuvable");
  const r = await one<{ paid: number; n: number }>("select coalesce(sum(amount), 0) as paid, count(*) as n from payments where invoice_id = ? and status = 'verifie'", [invoiceId]);
  let paid = Number(r?.paid ?? 0);
  // Anciennes factures marquées « payée » avant l'arrivée des paiements détaillés.
  if (!Number(r?.n) && inv.status === "payee") paid = Number(inv.amount);
  return { inv, paid, left: Math.max(0, Number(inv.amount) - paid) };
}

/** Met la facture à jour (payée ou non) d'après ses paiements vérifiés. */
async function refreshInvoice(invoiceId: string) {
  const { inv, paid } = await balance(invoiceId);
  const last = await one<{ method: string; verified_at: string }>("select method, verified_at from payments where invoice_id = ? and status = 'verifie' order by verified_at desc limit 1", [invoiceId]);
  if (paid >= Number(inv.amount)) {
    await run("update invoices set status = 'payee', method = ?, paid_at = ? where id = ?", [last?.method ?? null, last?.verified_at ?? now(), invoiceId]);
  } else {
    await run("update invoices set status = 'a_payer', method = ?, paid_at = null where id = ?", [last?.method ?? null, invoiceId]);
  }
}

/** Vérifie que le montant est possible pour cette facture. */
export async function checkAmount(invoiceId: string, amount: number) {
  const b = await balance(invoiceId);
  if (!Number.isFinite(amount) || amount < MIN_PAYMENT) throw new PayError(`Le montant minimum est de ${MIN_PAYMENT} FCFA.`);
  if (b.left <= 0) throw new PayError("Cette facture est déjà entièrement payée.");
  if (amount > b.left) throw new PayError(`Le montant dépasse le reste à payer (${b.left.toLocaleString("fr-FR")} FCFA).`);
  return b;
}

/** Enregistre un paiement, toujours en attente de confirmation. Renvoie son identifiant. */
export async function addPayment(p: { invoiceId: string; clientId: string; amount: number; method: string; channel: "manuel" | "notchpay"; note?: string; reference?: string }) {
  const id = uid();
  await run(
    "insert into payments(id, invoice_id, client_id, amount, method, channel, status, reference, note, created_at) values (?,?,?,?,?,?,'en_attente',?,?,?)",
    [id, p.invoiceId, p.clientId, Math.round(p.amount), p.method, p.channel, p.reference ?? null, (p.note || "").slice(0, 300), now()],
  );
  return id;
}

/** Valide un paiement : il reçoit un numéro de reçu et compte dans le total payé. Sans effet s'il l'est déjà. */
export async function markVerified(paymentId: string, by: string) {
  const r = await run("update payments set status = 'verifie', verified_at = ?, verified_by = ? where id = ? and status = 'en_attente'", [now(), by, paymentId]);
  if (!r.rowsAffected) return false;
  await run("update payments set number = ? where id = ?", [await nextNumber("REC"), paymentId]);
  const p = await one<{ invoice_id: string; client_id: string; amount: number }>("select invoice_id, client_id, amount from payments where id = ?", [paymentId]);
  if (p) {
    await refreshInvoice(p.invoice_id);
    await notifyUser(p.client_id, "factures", "Paiement confirmé", `${Number(p.amount).toLocaleString("fr-FR")} FCFA reçus, merci ! Votre reçu est disponible.`, "factures");
  }
  return true;
}

export async function markRefused(paymentId: string, by: string) {
  const r = await run("update payments set status = 'refuse', verified_at = ?, verified_by = ? where id = ? and status = 'en_attente'", [now(), by, paymentId]);
  const p = r.rowsAffected ? await one<{ client_id: string }>("select client_id from payments where id = ?", [paymentId]) : null;
  if (p) await notifyUser(p.client_id, "factures", "Paiement non confirmé", "Nous n'avons pas retrouvé ce paiement. Écrivez-nous pour vérifier ensemble.", "factures");
}

/* ---------- NotchPay ---------- */

/** Crée le paiement chez NotchPay et renvoie l'adresse de sa page de paiement sécurisée. */
export async function startOnline(o: { invoiceId: string; client: { id: string; email: string; full_name: string; phone: string }; amount: number; method: string; siteUrl: string }) {
  const key = process.env.NOTCHPAY_PUBLIC_KEY;
  if (!key) throw new PayError("Le paiement en ligne n'est pas encore activé. Vous pouvez payer par transfert puis nous prévenir.");
  if (!o.client.email && !o.client.phone) throw new PayError("Ajoutez votre e-mail ou votre téléphone dans « Mon compte » pour payer en ligne.");
  const { inv } = await checkAmount(o.invoiceId, o.amount);
  const reference = `EUL-${inv.number}-${Date.now().toString(36).toUpperCase()}`;
  const payId = await addPayment({ invoiceId: inv.id, clientId: o.client.id, amount: o.amount, method: o.method, channel: "notchpay", reference });

  const customer: Record<string, string> = {};
  if (o.client.full_name) customer.name = o.client.full_name;
  if (o.client.email) customer.email = o.client.email;
  if (o.client.phone) customer.phone = o.client.phone;

  const res = await fetch(`${API}/payments`, {
    method: "POST",
    headers: { Authorization: key, "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({
      amount: Math.round(o.amount),
      currency: "XAF",
      customer,
      reference,
      description: `${inv.number} · ${inv.label}`.slice(0, 200),
      callback: `${o.siteUrl}/api/paiement/retour`,
    }),
  });
  const json = (await res.json().catch(() => ({}))) as { authorization_url?: string; message?: string };
  if (!res.ok || !json.authorization_url) {
    console.error("[notchpay] init", res.status, json);
    await run("delete from payments where id = ? and status = 'en_attente'", [payId]);
    throw new PayError("Le paiement n'a pas pu démarrer. Réessayez dans un instant.");
  }
  return json.authorization_url;
}

/**
 * Demande à NotchPay l'état réel d'un paiement et le valide s'il est complet.
 * On ne se fie jamais à l'adresse de retour ni au contenu d'un webhook : on interroge toujours NotchPay.
 */
export async function confirmOnline(reference: string) {
  const key = process.env.NOTCHPAY_PUBLIC_KEY;
  const pay = await one<{ id: string; amount: number; status: string }>("select id, amount, status from payments where reference = ?", [reference]);
  if (!key || !pay) return { state: "inconnu" as const };
  if (pay.status === "verifie") return { state: "ok" as const, id: pay.id };

  const res = await fetch(`${API}/payments/${encodeURIComponent(reference)}`, { headers: { Authorization: key, Accept: "application/json" } });
  const json = (await res.json().catch(() => ({}))) as { transaction?: { status?: string; amount?: number; currency?: string } };
  const t = json.transaction;
  if (!res.ok || !t) {
    console.error("[notchpay] verify", res.status, json);
    return { state: "attente" as const, id: pay.id };
  }
  if (t.status === "complete" && Number(t.amount) >= Number(pay.amount) && (!t.currency || t.currency === "XAF")) {
    await markVerified(pay.id, "notchpay");
    return { state: "ok" as const, id: pay.id };
  }
  if (["failed", "canceled", "expired", "rejected", "abandoned"].includes(String(t.status))) {
    await run("update payments set status = 'refuse', verified_at = ?, verified_by = 'notchpay' where id = ? and status = 'en_attente'", [now(), pay.id]);
    return { state: "echec" as const, id: pay.id };
  }
  return { state: "attente" as const, id: pay.id };
}

/** Paiements en ligne restés en attente : on redemande leur état (au chargement de l'espace). */
export async function recheckPending(clientId?: string) {
  if (!notchpayEnabled()) return;
  const rows = await all<{ reference: string }>(
    `select reference from payments where channel = 'notchpay' and status = 'en_attente' and reference is not null${clientId ? " and client_id = ?" : ""} order by created_at desc limit 5`,
    clientId ? [clientId] : [],
  );
  await Promise.all(rows.map((r) => confirmOnline(r.reference).catch(() => undefined)));
}
