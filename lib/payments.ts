// Paiements des factures : en ligne (SasPay : Orange Money, MTN MoMo) ou par dépôt (transfert, virement).
// Côté serveur uniquement. Une facture peut être réglée en plusieurs fois ; seuls les paiements vérifiés comptent.
// Seul le client crée un paiement : l'équipe ne fait que confirmer (argent reçu) ou refuser (rien reçu) un dépôt signalé.
import { all, nextNumber, now, one, run, uid } from "./db";
import { notifyUser } from "./notify";

/** Clé secrète SasPay : sk_test_… (bac à sable) ou sk_live_… (vrais paiements). */
const KEY = () => process.env.SASPAY_SECRET_KEY || "";
/**
 * Adresse de l'API d'après la clé : une clé de test va toujours au bac à sable, jamais à l'API réelle
 * (SasPay choisit l'environnement d'après l'adresse appelée, pas d'après la clé).
 */
const API = () => (KEY().startsWith("sk_live_") ? "https://api.saspay.me/api/v1" : "https://sandbox-api.saspay.me/api/v1");

/** Moyens proposés au client pour payer en ligne. */
export const ONLINE_METHODS = ["Orange Money", "MTN MoMo"] as const;
/** Dépôts que le client peut signaler : ils laissent une référence de transaction que l'équipe retrouve dans ses relevés. */
export const DEPOSIT_METHODS = ["Orange Money", "MTN MoMo", "Virement"] as const;
/** Montant minimal d'un paiement, en FCFA. */
export const MIN_PAYMENT = 100;

export class PayError extends Error {}

export const saspayEnabled = () => /^sk_(test|live)_/.test(KEY());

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
export async function addPayment(p: { invoiceId: string; clientId: string; amount: number; method: string; channel: "manuel" | "saspay"; note?: string; reference?: string }) {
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

/* ---------- SasPay ---------- */

type Envelope<T> = { success?: boolean; data?: T; error?: unknown };

async function saspay<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data?: T; error?: unknown }> {
  const res = await fetch(`${API()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${KEY()}`, "Content-Type": "application/json", Accept: "application/json", ...(init?.headers || {}) },
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as Envelope<T>;
  return { ok: res.ok && json.success !== false, status: res.status, data: json.data, error: json.error };
}

/**
 * Crée une session de paiement chez SasPay et renvoie l'adresse de sa page de paiement sécurisée.
 * L'identifiant de la session est gardé comme référence du paiement.
 */
export async function startOnline(o: { invoiceId: string; client: { id: string; email: string; full_name: string; phone: string }; amount: number; method: string; siteUrl: string }) {
  if (!saspayEnabled()) throw new PayError("Le paiement en ligne n'est pas encore activé. Vous pouvez payer par transfert puis nous prévenir.");
  if (!o.client.email) throw new PayError("Ajoutez votre adresse e-mail dans « Mon compte » pour payer en ligne.");
  const { inv } = await checkAmount(o.invoiceId, o.amount);
  const payId = await addPayment({ invoiceId: inv.id, clientId: o.client.id, amount: o.amount, method: o.method, channel: "saspay" });

  const body: Record<string, unknown> = {
    amount: `${Math.round(o.amount)}.00`,
    currency: "XAF",
    country: "CM",
    customer_email: o.client.email,
    customer_name: o.client.full_name || o.client.email,
    description: `${inv.number} · ${inv.label}`.slice(0, 200),
    return_url: `${o.siteUrl}/api/paiement/retour?p=${payId}`,
    metadata: { invoice: inv.number, payment: payId, method: o.method },
  };
  if (o.client.phone) body.customer_phone = o.client.phone;

  const r = await saspay<{ id?: string; checkout_url?: string }>("/checkout-sessions/", { method: "POST", body: JSON.stringify(body) });
  if (!r.ok || !r.data?.id || !r.data.checkout_url) {
    console.error("[saspay] init", r.status, r.error);
    await run("delete from payments where id = ? and status = 'en_attente'", [payId]);
    throw new PayError("Le paiement n'a pas pu démarrer. Réessayez dans un instant.");
  }
  await run("update payments set reference = ? where id = ?", [r.data.id, payId]);
  return r.data.checkout_url;
}

/**
 * Demande à SasPay l'état réel d'un paiement (session puis transaction) et le valide s'il a abouti
 * pour le bon montant en FCFA. On ne se fie jamais à l'adresse de retour ni au contenu d'un webhook.
 */
export async function confirmOnline(paymentId: string) {
  const pay = await one<{ id: string; amount: number; status: string; reference: string | null }>(
    "select id, amount, status, reference from payments where id = ? and channel = 'saspay'",
    [paymentId],
  );
  if (!pay) return { state: "inconnu" as const };
  if (pay.status === "verifie") return { state: "ok" as const, id: pay.id };
  if (pay.status === "refuse") return { state: "echec" as const, id: pay.id };
  if (!saspayEnabled() || !pay.reference) return { state: "attente" as const, id: pay.id };

  const s = await saspay<{ status?: string; transaction_id?: string | null; transaction_status?: string | null }>(`/checkout-sessions/${encodeURIComponent(pay.reference)}/status/`);
  if (!s.ok || !s.data) {
    console.error("[saspay] session", s.status, s.error);
    return { state: "attente" as const, id: pay.id };
  }
  const sessionStatus = String(s.data.status || "").toUpperCase();

  if (s.data.transaction_id) {
    const t = await saspay<{ status?: string; requested_amount?: string | number; currency?: string }>(`/transactions/${encodeURIComponent(s.data.transaction_id)}/`);
    if (!t.ok || !t.data) {
      console.error("[saspay] transaction", t.status, t.error);
      return { state: "attente" as const, id: pay.id };
    }
    const st = String(t.data.status || "").toUpperCase();
    if (st === "SUCCESS" && Number(t.data.requested_amount) >= Number(pay.amount) && (!t.data.currency || t.data.currency === "XAF")) {
      await markVerified(pay.id, "saspay");
      return { state: "ok" as const, id: pay.id };
    }
    if (st === "FAILED" || st === "CANCELLED") {
      await refuseOnline(pay.id);
      return { state: "echec" as const, id: pay.id };
    }
    return { state: "attente" as const, id: pay.id };
  }

  if (["EXPIRED", "CANCELLED", "CANCELED", "FAILED"].includes(sessionStatus)) {
    await refuseOnline(pay.id);
    return { state: "echec" as const, id: pay.id };
  }
  return { state: "attente" as const, id: pay.id };
}

async function refuseOnline(id: string) {
  await run("update payments set status = 'refuse', verified_at = ?, verified_by = 'saspay' where id = ? and status = 'en_attente'", [now(), id]);
}

/** Paiements en ligne restés en attente : on redemande leur état (au chargement de l'espace, ou sur webhook). */
export async function recheckPending(clientId?: string, limit = 5) {
  if (!saspayEnabled()) return;
  const rows = await all<{ id: string }>(
    `select id from payments where channel = 'saspay' and status = 'en_attente' and reference is not null${clientId ? " and client_id = ?" : ""} order by created_at desc limit ${Math.min(20, Math.max(1, limit))}`,
    clientId ? [clientId] : [],
  );
  await Promise.all(rows.map((r) => confirmOnline(r.id).catch(() => undefined)));
}
