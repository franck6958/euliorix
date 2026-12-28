// Lien entre le devis signé, le projet et ses factures (acompte, solde, puis abonnement chaque mois). Côté serveur uniquement.
import { sendMail } from "./assistant";
import { addDays, all, db, nextNumber, now, one, run, todayISO, uid } from "./db";
import { emailTeam, notifyTeam, notifyUser } from "./notify";
import { PUSH_WINDOW_MS, confirmOnline, refreshInvoice } from "./payments";
import { fcfa, nextMonth, quotePlan, quoteSubscription, type QuoteLine } from "./platform";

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
      "select number from invoices where client_id = ? and quote_id is null and status <> 'annulee' and lower(label) like '%solde%' and created_at >= ? limit 1",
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

/* ---------- Annulation ---------- */

/** Prévient le client dans son espace, et par e-mail s'il l'accepte. */
async function tellClient(invoiceId: string, make: (i: { number: string; label: string; amount: number; due: string }) => { title: string; body: string; mail: string }) {
  const i = await one<{ number: string; label: string; amount: number; due: string; client_id: string; email: string; full_name: string; company: string; notif_mail: number; deleted_at: string | null }>(
    "select i.number, i.label, i.amount, i.due, i.client_id, p.email, p.full_name, p.company, p.notif_mail, p.deleted_at from invoices i join profiles p on p.id = i.client_id where i.id = ?", [invoiceId]);
  if (!i || i.deleted_at) return;
  const m = make(i);
  await notifyUser(i.client_id, "factures", m.title, m.body, "factures");
  if (Number(i.notif_mail) !== 1) return;
  const name = i.full_name || i.company;
  await sendMail(i.email, m.title, `Bonjour${name ? ` ${name}` : ""},\n\n${m.mail}\n\nL'équipe Euliorix`).catch(() => false);
}

/**
 * Annule une facture : elle reste visible, avec son motif, mais n'est plus due. Renvoie un message si c'est impossible.
 * Refusé dès que de l'argent est reçu ou en cours de vérification : on n'efface jamais un paiement.
 */
export async function cancelInvoice(id: string, reason: string): Promise<string | null> {
  // Paiements en ligne sans réponse : l'un d'eux a peut-être abouti entre-temps.
  const online = await all<{ id: string }>("select id from payments where invoice_id = ? and channel = 'saspay' and status = 'en_attente' order by created_at desc limit 5", [id]);
  for (const p of online) await confirmOnline(p.id).catch(() => undefined);
  const since = new Date(Date.now() - PUSH_WINDOW_MS).toISOString();
  // Contrôle et annulation en une seule écriture : un paiement qui arrive au même moment ne peut pas se glisser entre les deux.
  const r = await run(
    `update invoices set status = 'annulee', cancelled_at = ?, cancel_reason = ? where id = ? and status <> 'annulee'
       and not exists (select 1 from payments p where p.invoice_id = invoices.id and (p.status = 'verifie'
         or (p.status = 'en_attente' and (p.channel = 'manuel' or p.created_at > ?))))`,
    [now(), reason, id, since],
  );
  if (!r.rowsAffected) {
    const i = await one<{ status: string }>("select status from invoices where id = ?", [id]);
    if (!i) return "Facture introuvable";
    if (i.status === "annulee") return "Cette facture est déjà annulée.";
    if (await one("select id from payments where invoice_id = ? and status = 'verifie'", [id])) return "Vous avez déjà reçu de l'argent pour cette facture : elle ne peut plus être annulée.";
    return "Un paiement est en cours de vérification sur cette facture. Confirmez-le ou refusez-le avant d'annuler.";
  }
  // Une relance encore en attente d'envoi n'a plus lieu d'être.
  await run("update ai_drafts set status = 'ignore', sent_at = ? where status = 'brouillon' and ref_key in (?, ?)", [now(), `facture_retard:${id}`, `facture_echeance:${id}`]);
  await tellClient(id, (i) => ({
    title: `Facture ${i.number} annulée`,
    body: `${i.label} : vous n'avez plus rien à payer pour cette facture. Motif : ${reason}`,
    mail: `Votre facture ${i.number} est annulée : vous n'avez plus rien à payer pour elle.\n${i.label}, ${fcfa(Number(i.amount))}\n\nMotif : ${reason}`,
  }));
  return null;
}

/** Annulation faite par erreur : la facture redevient à payer, avec au moins 7 jours pour la régler. */
export async function restoreInvoice(id: string): Promise<boolean> {
  const soon = addDays(7);
  const r = await run("update invoices set status = 'a_payer', cancelled_at = null, cancel_reason = '', due = case when due < ? then ? else due end where id = ? and status = 'annulee'", [soon, soon, id]);
  if (!r.rowsAffected) return false;
  await refreshInvoice(id); // un paiement a pu arriver pendant l'annulation
  await tellClient(id, (i) => ({
    title: `Facture ${i.number} de nouveau active`,
    body: `${i.label} : l'annulation était une erreur, la facture est à régler avant le ${frDate(i.due)}.`,
    mail: `L'annulation de votre facture ${i.number} était une erreur : elle est de nouveau active.\n${i.label}\n\nMontant : ${fcfa(Number(i.amount))}, à régler avant le ${frDate(i.due)}. Si vous l'avez déjà payée, ne tenez pas compte de ce message.`,
  }));
  return true;
}

/* ---------- Abonnements mensuels ---------- */
// attente : signé, pas commencé · actif : facturé chaque mois · pause : plus facturé, en attente d'une décision · arrete : terminé.
// Le premier mois est payé avec l'acompte : la première facture automatique couvre donc le deuxième mois.

/** Nombre de mensualités en retard à partir duquel la facturation se met en pause. */
export const MAX_LATE = 2;

type Sub = { id: string; client_id: string; project_id: string | null; label: string; amount: number; status: string; anchor_day: number; next_date: string };
const frDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" });
const dayBefore = (iso: string) => new Date(Date.parse(iso) - 864e5).toISOString().slice(0, 10);

/** Devis signés avant l'arrivée des abonnements : on les enregistre « en attente », sans rien facturer. */
async function importOld() {
  const rows = await all<{ id: string; client_id: string; project_id: string | null; lines: string }>(
    `select id, client_id, project_id, lines from quotes q where status = 'signe' and lines like '%"mois"%'
       and not exists (select 1 from subscriptions s where s.quote_id = q.id)`,
  );
  for (const q of rows) {
    const s = quoteSubscription(JSON.parse(q.lines) as QuoteLine[]);
    if (s) await run("insert or ignore into subscriptions(id, client_id, quote_id, project_id, label, amount, created_at) values (?,?,?,?,?,?,?)", [uid(), q.client_id, q.id, q.project_id, s.label, s.amount, now()]);
  }
}

/** Le projet passe en ligne : son abonnement commence aujourd'hui. Sans effet s'il a déjà commencé. */
export async function startWithProject(projectId: string) {
  await importOld();
  const t = todayISO(), next = nextMonth(t);
  const s = await one<{ id: string; client_id: string; label: string }>("select id, client_id, label from subscriptions where project_id = ? and status = 'attente'", [projectId]);
  if (!s) return;
  const r = await run("update subscriptions set status = 'actif', start_date = ?, anchor_day = ?, next_date = ? where id = ? and status = 'attente'", [t, Number(t.slice(8, 10)), next, s.id]);
  if (r.rowsAffected) await notifyUser(s.client_id, "factures", "Votre abonnement commence", `${s.label}. Le premier mois est déjà compris, prochaine facture le ${frDate(next)}.`, "abonnements");
}

/** Nombre de mensualités de cet abonnement dont l'échéance est passée sans être entièrement payées. */
export async function lateMonths(id: string) {
  const r = await one<{ n: number }>(
    `select count(*) as n from invoices i where i.subscription_id = ? and i.due < ?
       and i.status <> 'annulee' and i.amount > coalesce((select sum(p.amount) from payments p where p.invoice_id = i.id and p.status = 'verifie'), 0)`, [id, todayISO()]);
  return Number(r?.n ?? 0);
}

/** L'équipe démarre ou reprend un abonnement, en choisissant la date de la prochaine facture (rien n'est facturé avant). */
export async function startSubscription(id: string, next: string) {
  const r = await run(
    "update subscriptions set status = 'actif', start_date = coalesce(start_date, ?), anchor_day = ?, next_date = ? where id = ? and status in ('attente','pause')",
    [todayISO(), Number(next.slice(8, 10)), next, id],
  );
  if (!r.rowsAffected) return false;
  const s = await one<Sub>("select * from subscriptions where id = ?", [id]);
  if (s) await notifyUser(s.client_id, "factures", "Votre abonnement est actif", `${s.label} : ${fcfa(Number(s.amount))} par mois, prochaine facture le ${frDate(next)}.`, "abonnements");
  if (next <= todayISO()) await billDue();
  return true;
}

/** Arrête un abonnement : plus aucune facture. Le service reste dû jusqu'à la fin du mois déjà facturé. */
export async function stopSubscription(id: string, by: "client" | "equipe", clientId?: string) {
  const t = todayISO();
  const r = await run(
    `update subscriptions set end_date = case when status = 'actif' and next_date > ? then next_date else ? end, status = 'arrete'
     where id = ? and ${clientId ? "client_id = ? and status in ('actif','pause')" : "status <> 'arrete'"}`,
    [t, t, id, ...(clientId ? [clientId] : [])],
  );
  if (!r.rowsAffected) return false;
  const s = await one<{ client_id: string; label: string; end_date: string; name: string }>(
    "select s.client_id, s.label, s.end_date, coalesce(nullif(p.company, ''), nullif(p.full_name, ''), p.email) as name from subscriptions s join profiles p on p.id = s.client_id where s.id = ?", [id]);
  if (s && by === "client") {
    const title = `${s.name || "Un client"} arrête son abonnement`;
    const body = `${s.label} : service à assurer jusqu'au ${frDate(s.end_date)}, plus aucune facture ensuite.`;
    await notifyTeam("factures", title, body, "abonnements");
    await emailTeam(`Euliorix : ${title}`, body);
  } else if (s) await notifyUser(s.client_id, "factures", "Votre abonnement est arrêté", `${s.label} : plus aucune nouvelle facture. Fin le ${frDate(s.end_date)}.`, "abonnements");
  return true;
}

/**
 * Crée les factures des mois commencés. Peut tourner plusieurs fois, ou sur deux serveurs à la fois : la facture et la date
 * suivante s'écrivent ensemble, seulement si ce mois est encore à facturer (et un index interdit deux factures du même mois).
 */
export async function billDue() {
  const t = todayISO();
  const subs = await all<Sub & { email: string; full_name: string; company: string; notif_mail: number }>(
    `select s.*, p.email, p.full_name, p.company, p.notif_mail from subscriptions s join profiles p on p.id = s.client_id
     where s.status = 'actif' and s.next_date <= ? and p.deleted_at is null`, [t]);
  let created = 0;
  for (const s of subs) {
    try {
      const late = await lateMonths(s.id);
      if (late >= MAX_LATE) {
        const r = await run("update subscriptions set status = 'pause' where id = ? and status = 'actif'", [s.id]);
        if (r.rowsAffected) {
          const title = `Abonnement en pause : ${s.company || s.full_name || s.email}`;
          const body = `${s.label} : ${late} mensualités impayées, plus rien n'est facturé. Contactez le client, puis reprenez ou arrêtez l'abonnement.`;
          await notifyTeam("factures", title, body, "abonnements");
          await emailTeam(`Euliorix : ${title}`, body);
        }
        continue;
      }
      // Serveur resté arrêté longtemps : les mois manqués sont rattrapés, un par un.
      for (let from = s.next_date, k = 0; from <= t && k < 12; k++) {
        const next = nextMonth(from, Number(s.anchor_day));
        const number = await nextNumber("FAC");
        const label = `Abonnement · ${s.label} · du ${frDate(from)} au ${frDate(dayBefore(next))}`;
        const due = addDays(7);
        const res = await db().batch([
          {
            sql: `insert or ignore into invoices(id, number, client_id, kind, label, amount, due, created_at, subscription_id, period)
                  select ?, ?, client_id, 'abonnement', ?, amount, ?, ?, id, next_date from subscriptions where id = ? and status = 'actif' and next_date = ?`,
            args: [uid(), number, label, due, now(), s.id, from],
          },
          { sql: "update subscriptions set next_date = ? where id = ? and status = 'actif' and next_date = ?", args: [next, s.id, from] },
        ], "write");
        if (!res[1].rowsAffected) break; // facturé par un autre serveur, ou arrêté entre-temps
        from = next;
        if (!res[0].rowsAffected) continue;
        created++;
        await notifyUser(s.client_id, "factures", `Facture ${number} disponible`, label, "factures");
        if (Number(s.notif_mail) === 1) {
          const name = s.full_name || s.company;
          await sendMail(s.email, `Votre facture ${number} : ${fcfa(Number(s.amount))}`,
            `Bonjour${name ? ` ${name}` : ""},\n\nVotre facture ${number} est disponible.\n${label}\n\nMontant : ${fcfa(Number(s.amount))}, à régler avant le ${frDate(due)}. Vous pouvez la payer depuis votre espace client, rubrique Factures.\n\nVotre abonnement est sans engagement : vous pouvez l'arrêter à tout moment dans la rubrique Abonnements.\n\nL'équipe Euliorix`,
          ).catch(() => false);
        }
      }
    } catch (e) {
      console.error("[abonnements]", s.id, e); // un abonnement en erreur ne bloque pas les autres ; nouvel essai dans une heure
    }
  }
  return created;
}

/** Facturation automatique, au plus une fois par heure, tous serveurs confondus. Ne lève jamais d'erreur. */
export async function maybeBill() {
  try {
    const s = Math.floor(Date.now() / 1000);
    const claim = await run("insert into counters(name, value) values ('abonnements', ?) on conflict(name) do update set value = excluded.value where counters.value <= ?", [s, s - 3300]);
    if (!claim.rowsAffected) return;
    await importOld();
    const n = await billDue();
    if (n) console.log(`[abonnements] ${n} facture(s) créée(s)`);
  } catch (e) {
    console.error("[abonnements]", e);
  }
}
