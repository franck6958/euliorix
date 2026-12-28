// Paiements des factures : en ligne (SasPay : demande Orange Money ou MTN MoMo envoyée sur le téléphone du client)
// ou par dépôt (transfert, virement).
// Côté serveur uniquement. Une facture peut être réglée en plusieurs fois ; seuls les paiements vérifiés comptent.
// Le client crée ses paiements : l'équipe confirme (argent reçu) ou refuse (rien reçu) un dépôt signalé.
// Seule exception : les espèces remises en main propre, que l'équipe enregistre elle-même.
import { addDays, all, db, nextNumber, now, one, run, todayISO, uid } from "./db";
import { nextMonth, quotePlan, type QuoteLine } from "./platform";
import { emailTeam, notifyTeam, notifyUser } from "./notify";
import { logSecurity } from "./audit";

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
/** Montant minimal accepté par SasPay pour un paiement en ligne (réponse de l'API : « Le montant minimum est de 200 XAF »). */
export const ONLINE_MIN = 200;

export class PayError extends Error {}

/** Clé de bac à sable : ses paiements sont fictifs. */
export const saspayTestKey = () => KEY().startsWith("sk_test_");
/** Sur le site en ligne, seule une clé réelle active le paiement : un paiement fictif ne doit jamais marquer une facture comme payée. */
export const saspayEnabled = () => KEY().startsWith("sk_live_") || (saspayTestKey() && process.env.NODE_ENV !== "production");

type InvoiceRow = { id: string; number: string; client_id: string; label: string; amount: number; status: string };

/** Total déjà payé (paiements vérifiés) et reste à payer d'une facture. */
export async function balance(invoiceId: string) {
  const inv = await one<InvoiceRow>("select id, number, client_id, label, amount, status from invoices where id = ?", [invoiceId]);
  if (!inv) throw new PayError("Facture introuvable");
  // Seul l'argent réellement reçu compte : la somme des paiements vérifiés, jamais le statut écrit sur la facture.
  const r = await one<{ paid: number }>("select coalesce(sum(amount), 0) as paid from payments where invoice_id = ? and status = 'verifie'", [invoiceId]);
  const paid = Number(r?.paid ?? 0);
  return { inv, paid, left: inv.status === "annulee" ? 0 : Math.max(0, Number(inv.amount) - paid) };
}

/**
 * Met la facture à jour (payée ou non) d'après ses paiements vérifiés.
 * Quand l'acompte d'un devis vient d'être réglé, le projet démarre : ses dates partent de ce jour, pas de la signature.
 */
export async function refreshInvoice(invoiceId: string) {
  const { inv, paid } = await balance(invoiceId);
  if (inv.status === "annulee") return; // annulée : seule l'équipe peut la réactiver
  const last = await one<{ method: string; verified_at: string }>("select method, verified_at from payments where invoice_id = ? and status = 'verifie' order by verified_at desc limit 1", [invoiceId]);
  if (paid > 0 && paid >= Number(inv.amount)) {
    const q = await one<{ project_id: string; lines: string; kind: string }>(
      "select q.project_id, q.lines, i.kind from invoices i join quotes q on q.id = i.quote_id where i.id = ? and q.project_id is not null", [invoiceId]);
    // En un seul bloc, et seulement au passage à « payée » : une seconde confirmation ne relance pas le projet.
    const first = "exists (select 1 from invoices where id = ? and status <> 'payee')";
    await db().batch([
      ...(q ? [{
        sql: `insert into project_events(id, project_id, body, created_at) select ?, ?, ?, ? where ${first}`,
        args: [uid(), q.project_id, q.kind === "solde" ? "Solde reçu, merci !" : "Acompte reçu, le projet démarre", now(), invoiceId],
      }] : []),
      ...(q && q.kind === "acompte" ? [{
        sql: `update projects set start_date = ?, eta = ? where id = ? and stage = 0 and ${first}`,
        args: [todayISO(), addDays(quotePlan(JSON.parse(q.lines) as QuoteLine[]).days), q.project_id, invoiceId],
      }] : []),
      // Abonnement sans projet : il commence quand son premier mois est payé (avec un projet, il commence à la mise en ligne).
      {
        sql: `update subscriptions set status = 'actif', start_date = ?, anchor_day = ?, next_date = ?
              where status = 'attente' and project_id is null and quote_id = (select quote_id from invoices where id = ? and kind = 'acompte') and ${first}`,
        args: [todayISO(), Number(todayISO().slice(8, 10)), nextMonth(todayISO()), invoiceId, invoiceId],
      },
      { sql: "update invoices set status = 'payee', method = ?, paid_at = ? where id = ?", args: [last?.method ?? null, last?.verified_at ?? now(), invoiceId] },
    ], "write");
  } else {
    await run("update invoices set status = 'a_payer', method = ?, paid_at = null where id = ?", [last?.method ?? null, invoiceId]);
  }
}

/**
 * Vérifie que le montant est possible pour cette facture. Pour un nouveau paiement du client (`reserve`), l'argent
 * déjà signalé ou en cours de paiement est mis de côté : le client ne peut pas payer deux fois la même somme.
 */
export async function checkAmount(invoiceId: string, amount: number, reserve = false) {
  const b = await balance(invoiceId);
  if (!Number.isFinite(amount) || amount < MIN_PAYMENT) throw new PayError(`Le montant minimum est de ${MIN_PAYMENT} FCFA.`);
  if (b.inv.status === "annulee") throw new PayError("Cette facture a été annulée : il n'y a plus rien à payer.");
  if (b.left <= 0) throw new PayError("Cette facture est déjà entièrement payée.");
  if (amount > b.left) throw new PayError(`Le montant dépasse le reste à payer (${b.left.toLocaleString("fr-FR")} FCFA).`);
  if (reserve) {
    const r = await one<{ n: number }>(
      "select coalesce(sum(amount), 0) as n from payments where invoice_id = ? and status = 'en_attente' and (channel = 'manuel' or created_at > ?)",
      [invoiceId, new Date(Date.now() - PUSH_WINDOW_MS).toISOString()],
    );
    const held = Number(r?.n ?? 0);
    const free = Math.max(0, b.left - held);
    if (amount > free) throw new PayError(`Un paiement de ${fcfaText(held)} est déjà en cours de vérification sur cette facture. ${free >= MIN_PAYMENT ? `Vous pouvez encore payer ${fcfaText(free)} au maximum.` : "Attendez sa confirmation avant de payer à nouveau."}`);
  }
  return b;
}

/** Enregistre un paiement, toujours en attente de confirmation. Renvoie son identifiant. */
export async function addPayment(p: { invoiceId: string; clientId: string; amount: number; method: string; channel: "manuel" | "saspay"; note?: string; reference?: string; idem?: string }) {
  const id = uid();
  // La facture a pu être annulée à l'instant : rien ne s'enregistre alors.
  const r = await run(
    `insert into payments(id, invoice_id, client_id, amount, method, channel, status, reference, note, created_at, idem)
     select ?,?,?,?,?,?,'en_attente',?,?,?,? where exists (select 1 from invoices where id = ? and status <> 'annulee')`,
    [id, p.invoiceId, p.clientId, Math.round(p.amount), p.method, p.channel, p.reference ?? null, (p.note || "").slice(0, 300), now(), p.idem ?? null, p.invoiceId],
  );
  if (!r.rowsAffected) throw new PayError("Cette facture vient d'être annulée : il n'y a plus rien à payer.");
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
    // Deux paiements ont abouti pour la même somme : l'argent est bien là, l'équipe doit rembourser ou reporter la différence.
    const b = await balance(p.invoice_id);
    // Paiement en ligne confirmé après l'annulation de la facture : tout est en trop.
    const cancelled = b.inv.status === "annulee";
    const over = Math.min(b.paid - (cancelled ? 0 : Number(b.inv.amount)), Number(p.amount));
    if (over > 0) {
      const title = cancelled ? `Paiement reçu sur la facture annulée ${b.inv.number} : ${fcfaText(over)}` : `Trop-perçu : ${fcfaText(over)} sur la facture ${b.inv.number}`;
      const body = cancelled ? "Le client a payé une facture que vous avez annulée. Remboursez-le, ou réactivez la facture." : "Le client a payé plus que le montant de la facture. Remboursez-le ou convenez avec lui d'un report.";
      await notifyTeam("factures", title, body, "factures");
      await emailTeam(`Euliorix : ${title}`, body);
    }
    // Paiement en ligne confirmé par SasPay : l'équipe est prévenue (pour un dépôt, c'est elle qui vient de confirmer).
    if (by === "saspay") {
      const inv = await one<{ number: string }>("select number from invoices where id = ?", [p.invoice_id]);
      await notifyTeam("factures", `Argent reçu : ${Number(p.amount).toLocaleString("fr-FR")} FCFA`, `Facture ${inv?.number ?? ""}, paiement confirmé par SasPay.`, "factures");
    }
  }
  return true;
}

export async function markRefused(paymentId: string, by: string) {
  const r = await run("update payments set status = 'refuse', verified_at = ?, verified_by = ? where id = ? and status = 'en_attente'", [now(), by, paymentId]);
  const p = r.rowsAffected ? await one<{ client_id: string }>("select client_id from payments where id = ?", [paymentId]) : null;
  if (p) await notifyUser(p.client_id, "factures", "Paiement non confirmé", "Nous n'avons pas retrouvé ce paiement. Écrivez-nous pour vérifier ensemble.", "factures");
}

/* ---------- SasPay ---------- */
// Documentation : https://docs.saspay.me (POST /payments/softpay/, GET /payments/{id}/verify/, webhooks).

/** Code réseau SasPay de chaque moyen proposé (Cameroun). */
const NETWORK: Record<(typeof ONLINE_METHODS)[number], string> = { "Orange Money": "orange_cm", "MTN MoMo": "mtn_cm" };
/** Préfixe des références SasPay « softpay » (les anciennes références sont des sessions de paiement hébergées). */
const SOFTPAY = "softpay:";
/** Au-delà, une demande restée sans réponse est présentée comme expirée et un nouvel essai est permis. */
export const PUSH_WINDOW_MS = 5 * 60 * 1000;

/** Il faut le code de paiement fourni par l'opérateur (OTP pré-paiement) : on renvoie ses instructions. */
export class OtpNeeded extends PayError {
  constructor(public instructions: string) {
    super("Pour ce moyen de paiement, l'opérateur demande d'abord un code de paiement.");
  }
}

/** Numéro camerounais (9 chiffres commençant par 6), avec ou sans +237. Renvoie le format international. */
export function normalizePhone(raw: string) {
  let d = String(raw || "").replace(/[\s.\-()]/g, "");
  if (d.startsWith("+")) d = d.slice(1);
  if (d.startsWith("00")) d = d.slice(2);
  if (d.length === 12 && d.startsWith("237")) d = d.slice(3);
  if (!/^6\d{8}$/.test(d)) throw new PayError("Numéro invalide : saisissez les 9 chiffres de votre numéro Mobile Money (ex. 6 70 00 00 00).");
  return `+237${d}`;
}
/** Numéro masqué pour les journaux et l'affichage : jamais le numéro complet. */
const fcfaText = (n: number) => `${Math.round(n).toLocaleString("fr-FR")} FCFA`;
export const maskPhone = (p: string) => `•••• ${p.slice(-2)}`;

type SasError = { message?: string; code?: string };
type Envelope<T> = { success?: boolean; data?: T; error?: SasError | string };

/** Premier message d'une erreur de champ ({ amount: ["…"] }). */
const fieldMessage = (e: Record<string, unknown>) => {
  for (const v of Object.values(e)) {
    if (typeof v === "string") return v;
    if (Array.isArray(v) && typeof v[0] === "string") return v[0];
  }
  return undefined;
};

/** Résumé d'une réponse SasPay pour le journal : jamais de numéro (suites de chiffres masquées) ni de clé. */
const scrub = (v: unknown) => JSON.stringify(v ?? null).replace(/\d{6,}/g, "•••").replace(/sk_(test|live)_\w+/g, "sk_•••").slice(0, 280);

async function saspay<T>(path: string, init?: RequestInit): Promise<{ ok: boolean; status: number; data?: T; error?: SasError; raw?: unknown }> {
  const res = await fetch(`${API()}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${KEY()}`, "Content-Type": "application/json", Accept: "application/json", ...(init?.headers || {}) },
    cache: "no-store",
  });
  const json = (await res.json().catch(() => ({}))) as Envelope<T> & SasError;
  const e = json.error as (SasError & { detail?: string } & Record<string, unknown>) | string | undefined;
  const error = typeof e === "object" && e ? { message: e.message || e.detail || fieldMessage(e), code: e.code } : e ? { message: e } : res.ok ? undefined : { message: json.message, code: typeof json.code === "string" ? json.code : undefined };
  // Réponse sous enveloppe { success, data } ; certains exemples de la documentation montrent l'objet seul.
  const data = (json.data ?? (res.ok ? json : undefined)) as T | undefined;
  return { ok: res.ok && json.success !== false, status: res.status, data, error, raw: res.ok ? undefined : json };
}

/** Instructions de l'opérateur pour obtenir le code de paiement, d'après GET /pricing/my-rates/. */
async function otpInstructions(network: string) {
  const r = await saspay<{ network_code?: string; payin?: { otp_instructions?: string } }[]>("/pricing/my-rates/");
  const row = Array.isArray(r.data) ? r.data.find((x) => x.network_code === network) : undefined;
  return row?.payin?.otp_instructions || "Composez le code indiqué par votre opérateur pour obtenir votre code de paiement.";
}

type PayRow = { id: string; amount: number; status: string; reference: string | null; created_at: string };

/**
 * Lance un paiement Mobile Money : SasPay envoie une demande sur le téléphone du client, qui la valide avec son code secret
 * (jamais saisi sur notre site). Le montant est validé ici contre le reste à payer de la facture.
 * Idempotent : la même clé `idem` (double clic, réseau coupé) renvoie le paiement déjà créé, sans nouvelle demande.
 * Certains opérateurs passent par une page de paiement : on renvoie alors son adresse (`url`).
 */
export async function startPush(o: {
  invoiceId: string;
  client: { id: string; email: string; full_name: string };
  amount: number;
  method: (typeof ONLINE_METHODS)[number];
  phone: string;
  idem: string;
  otp?: string;
  siteUrl: string;
}): Promise<{ id: string; url: string | null; instructions: string[]; resumed?: boolean }> {
  if (!saspayEnabled()) throw new PayError("Le paiement en ligne n'est pas encore activé. Vous pouvez payer par transfert puis nous prévenir.");
  if (!o.client.email) throw new PayError("Ajoutez votre adresse e-mail dans « Mon compte » pour payer en ligne.");
  if (!/^[\w-]{8,64}$/.test(o.idem)) throw new PayError("Demande invalide. Rechargez la page puis réessayez.");
  const phone = normalizePhone(o.phone);
  const otp = (o.otp || "").replace(/\s/g, "");
  if (otp && !/^[\w-]{3,16}$/.test(otp)) throw new PayError("Code de paiement invalide.");

  // Même essai déjà reçu : on renvoie le même paiement.
  const same = await one<PayRow>("select id, amount, status, reference, created_at from payments where client_id = ? and idem = ?", [o.client.id, o.idem]);
  if (same) return { id: same.id, url: null, instructions: [], resumed: true };
  // Une demande est déjà en cours sur cette facture : on la suit au lieu d'en envoyer une seconde.
  const since = new Date(Date.now() - PUSH_WINDOW_MS).toISOString();
  const busy = await one<PayRow>(
    "select id, amount, status, reference, created_at from payments where invoice_id = ? and channel = 'saspay' and status = 'en_attente' and reference like ? and created_at > ? order by created_at desc limit 1",
    [o.invoiceId, `${SOFTPAY}%`, since],
  );
  if (busy) return { id: busy.id, url: null, instructions: [], resumed: true };

  if (o.amount < ONLINE_MIN) throw new PayError(`Le paiement en ligne commence à ${ONLINE_MIN} FCFA. En dessous, payez par transfert puis utilisez « J'ai déjà payé ».`);
  // Essais précédents restés sans réponse : l'un d'eux a peut-être abouti entre-temps.
  const older = await all<{ id: string }>("select id from payments where invoice_id = ? and channel = 'saspay' and status = 'en_attente' and reference is not null order by created_at desc limit 3", [o.invoiceId]);
  for (const p of older) await confirmOnline(p.id).catch(() => undefined);
  const { inv } = await checkAmount(o.invoiceId, o.amount, true);
  let payId: string;
  try {
    payId = await addPayment({ invoiceId: inv.id, clientId: o.client.id, amount: o.amount, method: o.method, channel: "saspay", idem: o.idem });
  } catch {
    // Deux clics simultanés : l'index unique a gardé le premier.
    const first = await one<PayRow>("select id, amount, status, reference, created_at from payments where client_id = ? and idem = ?", [o.client.id, o.idem]);
    if (first) return { id: first.id, url: null, instructions: [], resumed: true };
    throw new PayError("Le paiement n'a pas pu démarrer. Réessayez dans un instant.");
  }

  const [first_name, ...rest] = (o.client.full_name || "").trim().split(/\s+/);
  const network = NETWORK[o.method];
  const body: Record<string, unknown> = {
    amount: `${Math.round(o.amount)}.00`,
    currency: "XAF",
    country: "CM",
    network,
    description: `${inv.number} · ${inv.label}`.slice(0, 200),
    customer: { email: o.client.email, first_name: first_name || "Client", last_name: rest.join(" ") || first_name || "Euliorix", phone },
    metadata: { invoice: inv.number, payment: payId },
    // Utilisée seulement si l'opérateur passe par une page de paiement.
    return_url: `${o.siteUrl}/api/paiement/retour?p=${payId}`,
  };
  if (otp) body.otp = otp;

  const r = await saspay<{ id?: string; status?: string; checkout_url?: string; instructions?: unknown }>("/payments/softpay/", {
    method: "POST",
    headers: { "Idempotency-Key": o.idem },
    body: JSON.stringify(body),
  });
  if (!r.ok || !r.data?.id) {
    await run("delete from payments where id = ? and status = 'en_attente'", [payId]);
    const code = r.error?.code || "";
    console.error("[saspay] softpay", r.status, code, o.method, maskPhone(phone));
    const why = r.error?.message ? `${r.error.message} (HTTP ${r.status}${code ? `, ${code}` : ""})` : `HTTP ${r.status} ${r.ok ? "réponse sans identifiant " + scrub(r.data) : scrub(r.raw)}`;
    await logSecurity("paiement_saspay_refuse", `${o.method} · ${inv.number} · ${fcfaText(o.amount)}`, null, why.replace(/\d{6,}/g, "•••").slice(0, 300));
    if (code === "prepayment_otp_missing") throw new OtpNeeded(await otpInstructions(network));
    if (code === "invalid_customer") throw new PayError("Le numéro ou vos informations ont été refusés. Vérifiez le numéro puis réessayez.");
    if (code === "invalid_method" || code === "no_route_available") throw new PayError(`${o.method} est momentanément indisponible. Essayez l'autre moyen ou réessayez plus tard.`);
    if (r.status === 409) throw new PayError("Ce paiement est déjà en cours de traitement. Patientez un instant.");
    if (r.status === 401 || r.status === 403) throw new PayError("Le paiement en ligne est momentanément indisponible. Payez par transfert puis utilisez « J'ai déjà payé », ou réessayez plus tard.");
    // Refus d'un champ (montant, numéro…) : le message de SasPay est clair, on le montre tel quel.
    if (r.status === 400 && r.error?.message && r.error.message.length < 200) throw new PayError(`Paiement refusé par SasPay : ${r.error.message}`);
    throw new PayError("Le paiement n'a pas pu démarrer. Réessayez dans un instant.");
  }
  await run("update payments set reference = ? where id = ?", [`${SOFTPAY}${r.data.id}`, payId]);
  if (String(r.data.status || "").toUpperCase() === "FAILED") await refuseOnline(payId);
  const instructions = Array.isArray(r.data.instructions) ? r.data.instructions.filter((x): x is string => typeof x === "string").slice(0, 6) : [];
  const url = typeof r.data.checkout_url === "string" && /^https:\/\//.test(r.data.checkout_url) ? r.data.checkout_url : null;
  return { id: payId, url, instructions };
}

export type OnlineState = "ok" | "echec" | "attente" | "expire" | "inconnu";

/** Valide le paiement s'il a abouti pour le bon montant en FCFA, le refuse s'il a échoué. */
async function settle(pay: PayRow, status: string, amount: unknown, currency: unknown): Promise<OnlineState | null> {
  const st = status.toUpperCase();
  if (st === "SUCCESS") {
    if (Number(amount) >= Number(pay.amount) && (!currency || currency === "XAF")) {
      await markVerified(pay.id, "saspay");
      return "ok";
    }
    console.error("[saspay] montant ou devise inattendus", pay.id, amount, currency);
    return "attente"; // laissé à vérifier par l'équipe
  }
  if (st === "FAILED" || st === "CANCELLED") {
    await refuseOnline(pay.id);
    return "echec";
  }
  return null;
}

/**
 * Demande à SasPay l'état réel d'un paiement et le valide s'il a abouti pour le bon montant en FCFA.
 * On ne se fie jamais au navigateur, à l'adresse de retour ni au contenu d'un webhook.
 */
export async function confirmOnline(paymentId: string): Promise<{ state: OnlineState; id?: string }> {
  const pay = await one<PayRow>("select id, amount, status, reference, created_at from payments where id = ? and channel = 'saspay'", [paymentId]);
  if (!pay) return { state: "inconnu" };
  if (pay.status === "verifie") return { state: "ok", id: pay.id };
  if (pay.status === "refuse") return { state: "echec", id: pay.id };
  const waiting = () => ({ state: (Date.now() - Date.parse(pay.created_at) > PUSH_WINDOW_MS ? "expire" : "attente") as OnlineState, id: pay.id });
  if (!saspayEnabled() || !pay.reference) return waiting();

  if (pay.reference.startsWith(SOFTPAY)) {
    const v = await saspay<{ status?: string; requested_amount?: string | number; currency?: string }>(`/payments/${encodeURIComponent(pay.reference.slice(SOFTPAY.length))}/verify/`);
    if (!v.ok || !v.data) {
      console.error("[saspay] verify", v.status, v.error?.code);
      return waiting();
    }
    const s = await settle(pay, String(v.data.status || ""), v.data.requested_amount, v.data.currency);
    return s && s !== "attente" ? { state: s, id: pay.id } : waiting();
  }

  // Anciens paiements par page hébergée (session de paiement).
  const s = await saspay<{ status?: string; transaction_id?: string | null }>(`/checkout-sessions/${encodeURIComponent(pay.reference)}/status/`);
  if (!s.ok || !s.data) {
    console.error("[saspay] session", s.status, s.error?.code);
    return waiting();
  }
  if (s.data.transaction_id) {
    const t = await saspay<{ status?: string; requested_amount?: string | number; currency?: string }>(`/transactions/${encodeURIComponent(s.data.transaction_id)}/`);
    if (!t.ok || !t.data) return waiting();
    const r = await settle(pay, String(t.data.status || ""), t.data.requested_amount, t.data.currency);
    return r && r !== "attente" ? { state: r, id: pay.id } : waiting();
  }
  if (["EXPIRED", "CANCELLED", "CANCELED", "FAILED"].includes(String(s.data.status || "").toUpperCase())) {
    await refuseOnline(pay.id);
    return { state: "echec", id: pay.id };
  }
  return waiting();
}

async function refuseOnline(id: string) {
  await run("update payments set status = 'refuse', verified_at = ?, verified_by = 'saspay' where id = ? and status = 'en_attente'", [now(), id]);
}

/** Paiement en ligne désigné par un webhook (identifiant de transaction SasPay). */
export async function paymentBySaspayId(saspayId: string) {
  if (!/^[\w-]{6,64}$/.test(saspayId)) return null;
  const r = await one<{ id: string }>("select id from payments where channel = 'saspay' and reference = ?", [`${SOFTPAY}${saspayId}`]);
  return r?.id ?? null;
}

/** Paiements en ligne restés en attente : on redemande leur état (au chargement de l'espace, ou sur webhook). */
export async function recheckPending(clientId?: string, limit = 5) {
  if (!saspayEnabled()) return;
  const rows = await all<{ id: string }>(
    `select id from payments where channel = 'saspay' and status = 'en_attente' and reference is not null${clientId ? " and client_id = ?" : ""} order by created_at desc limit ${Math.min(20, Math.max(1, limit))}`,
    clientId ? [clientId] : [],
  );
  await Promise.all(rows.map((r) => confirmOnline(r.id).catch(() => undefined)));
  await alertStalePending().catch(() => undefined);
}

/** Délai après lequel un paiement en ligne toujours sans confirmation déclenche une alerte à l'équipe. */
export const STALE_MS = 15 * 60 * 1000;

/**
 * Paiements en ligne restés « en attente » plus de 15 minutes : on redemande leur état à SasPay ; s'ils sont toujours
 * sans réponse, l'équipe est prévenue (notification et e-mail), une seule fois par paiement, pour vérifier dans SasPay.
 */
export async function alertStalePending() {
  if (!saspayEnabled()) return 0;
  const before = new Date(Date.now() - STALE_MS).toISOString();
  const since = new Date(Date.now() - 7 * 864e5).toISOString();
  const rows = await all<{ id: string; amount: number; method: string; created_at: string; number: string; client: string }>(
    `select p.id, p.amount, p.method, p.created_at, i.number, coalesce(nullif(pr.company, ''), nullif(pr.full_name, ''), pr.email, '') as client
     from payments p join invoices i on i.id = p.invoice_id left join profiles pr on pr.id = p.client_id
     where p.channel = 'saspay' and p.status = 'en_attente' and p.reference is not null and p.alerted_at is null
       and p.created_at < ? and p.created_at > ? order by p.created_at limit 10`,
    [before, since],
  );
  let sent = 0;
  for (const p of rows) {
    const st = await confirmOnline(p.id).catch(() => null);
    if (st && (st.state === "ok" || st.state === "echec")) continue; // réglé entre-temps
    // Réservation de l'alerte : deux chargements simultanés n'en envoient qu'une.
    const claim = await run("update payments set alerted_at = ? where id = ? and alerted_at is null", [now(), p.id]);
    if (!claim.rowsAffected) continue;
    const mins = Math.round((Date.now() - Date.parse(p.created_at)) / 60000);
    const title = `Paiement en ligne sans confirmation : ${fcfaText(p.amount)}`;
    const body = `${p.client || "Un client"} · facture ${p.number} · ${p.method}, lancé il y a ${mins} min. Vérifiez son statut dans SasPay (Transactions).`;
    await notifyTeam("factures", title, body, "factures");
    await emailTeam(`Euliorix : ${title}`, `${body}\n\nSi SasPay indique SUCCESS, l'argent est reçu mais le site ne l'a pas confirmé : signalez-le pour correction. Si la transaction est en échec ou abandonnée, rien à faire.`);
    sent++;
  }
  return sent;
}
