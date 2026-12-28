import { NextResponse } from "next/server";
import type { InValue } from "@libsql/client";
import { currentUser, mfaPending, type Profile } from "@/lib/auth";
import { afterAction } from "@/lib/notify";
import { aiEnabled, maybeScan, scan, sendDraft } from "@/lib/assistant";
import { MAX_LATE, cancelInvoice, createBalance, depositMissing, lateMonths, maybeBill, restoreInvoice, startSubscription, startWithProject, stopSubscription } from "@/lib/billing";
import { QUOTE_VALID_DAYS, STAGES, linesTotals, quoteExpired, quotePlan, quoteSubscription, type QuoteLine as FullLine } from "@/lib/platform";
import { addDays, all, db, nextNumber, now, one, run, todayISO, uid } from "@/lib/db";
import { ACCOUNTS, isCategory, type LedgerKind } from "@/lib/compta";
import { guard, readJson, tooMany } from "@/lib/security";
import { defaultCatalog } from "@/lib/platform";
import { DEPOSIT_METHODS, PayError, addPayment, checkAmount, markRefused, markVerified, recheckPending, saspayEnabled, saspayTestKey, MIN_PAYMENT } from "@/lib/payments";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const STAGE_NAMES = STAGES;

class Refus extends Error {}
const bool = (v: unknown) => Number(v) === 1;
const txt = (v: unknown, max: number) => String(v ?? "").trim().slice(0, max);

/* =================== Lecture =================== */
export async function GET() {
  const me = await currentUser();
  if (!me) return NextResponse.json({ user: null, mfa: await mfaPending() });
  if (await tooMany(`lire:${me.id}`, 120, 60)) return NextResponse.json({ error: "Trop de demandes. Patientez une minute." }, { status: 429 });
  const team = me.role === "equipe";
  const mine = team ? "" : " where client_id = ?";
  const a: InValue[] = team ? [] : [me.id];
  // Paiements en ligne restés en attente (client parti avant le retour) : on redemande leur état à SasPay.
  await recheckPending(team ? undefined : me.id).catch(() => undefined);

  // Factures mensuelles : le serveur s'en charge toutes les heures ; ce passage rattrape un serveur resté endormi.
  await maybeBill();

  const [profiles, projects, events, deliverables, quotes, invoices, tickets, messages, leads, payments, subscriptions] = await Promise.all([
    team ? all<Profile>("select * from profiles order by created_at desc") : all<Profile>("select * from profiles where id = ?", [me.id]),
    all<Record<string, unknown>>(`select * from projects${mine} order by created_at desc`, a),
    all<Record<string, unknown>>(`select e.* from project_events e join projects p on p.id = e.project_id${team ? "" : " where p.client_id = ?"} order by e.created_at`, a),
    all<Record<string, unknown>>(`select d.* from deliverables d join projects p on p.id = d.project_id${team ? "" : " where p.client_id = ?"} order by d.created_at`, a),
    all<Record<string, unknown>>(`select * from quotes${mine} order by created_at desc`, a),
    all<Record<string, unknown>>(`select * from invoices${mine} order by created_at desc`, a),
    all<Record<string, unknown>>(`select * from tickets${mine} order by created_at desc`, a),
    all<Record<string, unknown>>(`select m.* from messages m join tickets t on t.id = m.ticket_id${team ? "" : " where t.client_id = ?"} order by m.created_at`, a),
    team ? all<Record<string, unknown>>("select * from leads order by created_at desc") : Promise.resolve([]),
    all<Record<string, unknown>>(`select * from payments${mine} order by created_at`, a),
    all<Record<string, unknown>>(`select * from subscriptions${mine} order by created_at desc`, a),
  ]);
  // Assistant IA (équipe seulement) : analyse automatique en arrière-plan, au plus toutes les 6 heures.
  const drafts = team ? await all<Record<string, unknown>>("select * from ai_drafts order by created_at desc limit 200") : [];
  // Comptabilité (équipe seulement).
  const ledger = team ? await all<Record<string, unknown>>("select * from ledger order by date desc, created_at desc") : [];
  if (team) void maybeScan().catch(() => undefined);

  return NextResponse.json({
    user: { id: me.id },
    data: {
      profiles: profiles.map((p) => ({ ...p, notif_wa: bool(p.notif_wa), notif_mail: bool(p.notif_mail) })),
      projects: projects.map((p) => ({
        ...p,
        project_events: events.filter((e) => e.project_id === p.id),
        deliverables: deliverables.filter((d) => d.project_id === p.id),
      })),
      quotes: quotes.map((q) => ({ ...q, lines: JSON.parse(String(q.lines || "[]")) })),
      invoices: invoices.map((i) => {
        const mine = payments.filter((p) => p.invoice_id === i.id);
        const ok = mine.filter((p) => p.status === "verifie");
        // Payée = l'argent vérifié couvre la facture. Le statut est recalculé ici, jamais repris tel quel.
        const paid = ok.reduce((n, p) => n + Number(p.amount), 0);
        return { ...i, paid, status: i.status === "annulee" ? "annulee" : paid > 0 && paid >= Number(i.amount) ? "payee" : "a_payer", payments: mine };
      }),
      subscriptions,
      online: saspayEnabled(),
      testKey: team && saspayTestKey(),
      tickets: tickets.map((t) => ({ ...t, messages: messages.filter((m) => m.ticket_id === t.id).map((m) => ({ ...m, from_team: bool(m.from_team) })) })),
      leads,
      drafts,
      ledger: ledger.map((l) => ({ ...l, recurring: bool(l.recurring) })),
      ai: team ? aiEnabled() : false,
    },
  });
}

/* =================== Actions =================== */
type Body = Record<string, unknown> & { action?: string };

export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  const me = await currentUser();
  if (!me) return NextResponse.json({ error: "Votre session a expiré. Reconnectez-vous." }, { status: 401 });
  try {
    if (await tooMany(`espace:${me.id}`, 120, 60)) throw new Refus("Trop d'actions en peu de temps. Patientez une minute.");
    const b = await readJson<Body>(req);
    const handler = b.action ? ACTIONS[b.action] : undefined;
    if (!handler) throw new Refus("Action inconnue");
    // Un client ne peut pas inonder l'équipe de demandes, messages ou devis.
    if (me.role !== "equipe" && CREATES.has(b.action!) && (await tooMany(`creer:${me.id}`, 30, 3600))) throw new Refus("Trop d'envois en peu de temps. Réessayez dans une heure.");
    const result = await handler(me, b);
    await afterAction(b.action!, me, b); // notifications (une erreur ici ne bloque jamais l'action)
    return NextResponse.json({ ok: true, ...(result ?? {}) });
  } catch (e) {
    if (e instanceof Refus || e instanceof PayError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[espace]", e);
    return NextResponse.json({ error: "Une erreur est survenue. Réessayez dans un instant." }, { status: 500 });
  }
}

const CREATES = new Set(["ticket.create", "ticket.reply", "quote.request", "payment.declare"]);
const needTeam = (me: Profile) => {
  if (me.role !== "equipe") throw new Refus("Action réservée à l'équipe");
};
const event = (projectId: string, body: string) =>
  run("insert into project_events(id, project_id, body, created_at) values (?,?,?,?)", [uid(), projectId, body.slice(0, 500), now()]);

/** Livrable en attente de validation, appartenant au client connecté. */
async function ownPendingDeliverable(me: Profile, id: unknown) {
  const d = await one<{ id: string; project_id: string; name: string; mods_left: number }>(
    "select d.id, d.project_id, d.name, p.mods_left from deliverables d join projects p on p.id = d.project_id where d.id = ? and p.client_id = ? and d.status = 'a_valider'",
    [String(id), me.id],
  );
  if (!d) throw new Refus("Élément introuvable");
  return d;
}

async function ticketAllowed(me: Profile, id: unknown) {
  const t = await one<{ id: string; client_id: string }>("select id, client_id from tickets where id = ?", [String(id)]);
  if (!t || (t.client_id !== me.id && me.role !== "equipe")) throw new Refus("Demande introuvable");
  return t;
}

type QuoteLine = { id?: string; name?: string; price?: number; q?: number; unit?: string; from?: boolean; base?: boolean; days?: number };
const UNITS = ["fixe", "mois", "page"];
const qty = (v: unknown) => Math.min(100, Math.max(1, Math.round(Number(v)) || 1));

/** Lignes d'un devis préparé par l'équipe : on garde ses prix, mais chaque champ est contrôlé (pas de montant négatif, etc.). */
function checkLines(lines: unknown): QuoteLine[] {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 30) throw new Refus("Demande invalide");
  return lines.map((raw) => {
    const l = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const price = Math.round(Number(l.price));
    if (!Number.isFinite(price) || price < 0 || price > 1_000_000_000) throw new Refus("Prix invalide");
    const name = txt(l.name, 200);
    if (!name) throw new Refus("Ligne sans nom");
    return {
      id: txt(l.id, 80), name, price, q: qty(l.q),
      unit: UNITS.includes(String(l.unit)) ? String(l.unit) : "fixe",
      base: l.base === true,
      days: Math.min(365, Math.max(0, Math.round(Number(l.days)) || 0)),
    };
  });
}

/** Devis prêt à être envoyé au client : prix fermes (plus de « à partir de ») et montants payables. */
function firmLines(lines: unknown) {
  const out = checkLines(lines).map((l) => ({ ...l, from: false }));
  const t = linesTotals(out as FullLine[]);
  if (t.once + t.month <= 0) throw new Refus("Indiquez un prix sur au moins une ligne.");
  if ((t.once > 0 && t.once < 1000) || (t.month > 0 && t.month < MIN_PAYMENT)) throw new Refus("Le total du devis est trop faible pour être facturé.");
  return JSON.stringify(out);
}

/**
 * Lignes d'une demande de devis faite par un client : le navigateur n'envoie que des identifiants et des quantités.
 * Le nom, le prix et le délai viennent toujours du catalogue du serveur : un client ne peut pas choisir son prix.
 */
function catalogLines(lines: unknown): QuoteLine[] {
  if (!Array.isArray(lines) || lines.length === 0 || lines.length > 30) throw new Refus("Demande invalide");
  const catalog = defaultCatalog();
  const seen = new Set<string>();
  return lines.map((raw) => {
    const l = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
    const it = catalog.find((x) => x.id === String(l.id));
    if (!it || seen.has(it.id)) throw new Refus("Élément inconnu dans la demande");
    seen.add(it.id);
    return { id: it.id, name: it.name, price: it.price, q: it.qty ? qty(l.q) : 1, unit: it.unit, from: !!it.from, base: !!it.base, days: it.days ?? 0 };
  });
}

/** Liste d'identifiants envoyée par le navigateur (sélection multiple). */
function idList(v: unknown) {
  const ids = Array.isArray(v) ? [...new Set(v.map(String))].filter(Boolean) : [];
  if (!ids.length || ids.length > 200) throw new Refus("Sélection invalide");
  return ids;
}

const ACTIONS: Record<string, (me: Profile, b: Body) => Promise<Record<string, unknown> | void>> = {
  /* ----- Projets (équipe) ----- */
  async "project.stage"(me, b) {
    needTeam(me);
    const stage = Math.min(STAGE_NAMES.length - 1, Math.max(0, Math.round(Number(b.stage))));
    if (!Number.isFinite(stage)) throw new Refus("Étape invalide");
    const p = await one<{ id: string; stage: number }>("select id, stage from projects where id = ?", [String(b.id)]);
    if (!p) throw new Refus("Projet introuvable");
    if (stage > Number(p.stage) && (await depositMissing(p.id))) throw new Refus("L'acompte n'est pas encore reçu : le projet ne peut pas avancer.");
    // À la mise en ligne, le solde du devis est facturé (avant de changer d'étape : en cas d'erreur, on peut recommencer).
    const live = STAGE_NAMES.indexOf("Mise en ligne");
    const balance = stage >= live && Number(p.stage) < live ? await createBalance(p.id, true) : undefined;
    const r = await run("update projects set stage = ? where id = ? and stage = ?", [stage, p.id, p.stage]);
    if (!r.rowsAffected) throw new Refus("L'étape vient d'être modifiée. Actualisez la page.");
    if (stage >= live && Number(p.stage) < live) await startWithProject(p.id);
    await event(p.id, `Étape « ${STAGE_NAMES[stage]} » commencée`);
    return { balance };
  },
  // Solde d'un projet déjà en ligne qui n'a pas été facturé automatiquement.
  async "project.balance"(me, b) {
    needTeam(me);
    const r = await createBalance(String(b.id), false);
    if (r === "existe") throw new Refus("La facture de solde existe déjà.");
    if (r === "aucune") throw new Refus("Aucun solde à facturer : ce projet n'est pas relié à un devis signé.");
  },
  async "project.event"(me, b) {
    needTeam(me);
    const body = txt(b.body, 500);
    if (!body) throw new Refus("Texte manquant");
    await event(String(b.pid), body);
  },
  async "deliverable.add"(me, b) {
    needTeam(me);
    const name = txt(b.name, 200);
    const url = /^https?:\/\//i.test(String(b.url || "")) ? txt(b.url, 1000) : "";
    if (!name) throw new Refus("Nom manquant");
    await run("insert into deliverables(id, project_id, name, url, created_at) values (?,?,?,?,?)", [uid(), String(b.pid), name, url, now()]);
    await event(String(b.pid), `Nouveau dépôt : ${name}`);
  },

  /* ----- Livrables (client) ----- */
  async "deliverable.validate"(me, b) {
    const d = await ownPendingDeliverable(me, b.id);
    await run("update deliverables set status = 'valide' where id = ?", [d.id]);
    await event(d.project_id, `${d.name} : validé par le client`);
  },
  async "deliverable.changes"(me, b) {
    const d = await ownPendingDeliverable(me, b.id);
    if (Number(d.mods_left) <= 0) throw new Refus("Plus de série de modifications incluse");
    await db().batch([
      { sql: "update deliverables set status = 'modifs', note = ? where id = ?", args: [txt(b.note, 2000), d.id] },
      { sql: "update projects set mods_left = mods_left - 1 where id = ?", args: [d.project_id] },
      { sql: "insert into project_events(id, project_id, body, created_at) values (?,?,?,?)", args: [uid(), d.project_id, `Modifications demandées sur « ${d.name} »`, now()] },
    ], "write");
  },

  /* ----- Demandes d'aide ----- */
  async "ticket.create"(me, b) {
    const subject = txt(b.subject, 200), body = txt(b.body, 5000);
    if (!subject || !body) throw new Refus("Sujet et message requis");
    const id = uid();
    await run("insert into tickets(id, client_id, subject, created_at) values (?,?,?,?)", [id, me.id, subject, now()]);
    await run("insert into messages(id, ticket_id, author_id, from_team, body, created_at) values (?,?,?,?,?,?)", [uid(), id, me.id, me.role === "equipe" ? 1 : 0, body, now()]);
    return { id };
  },
  async "ticket.reply"(me, b) {
    const t = await ticketAllowed(me, b.id);
    const body = txt(b.body, 5000);
    if (!body) throw new Refus("Message vide");
    await run("insert into messages(id, ticket_id, author_id, from_team, body, created_at) values (?,?,?,?,?,?)", [uid(), t.id, me.id, me.role === "equipe" ? 1 : 0, body, now()]);
    await run("update tickets set status = 'ouvert' where id = ?", [t.id]);
  },
  /* ----- Assistant IA : l'équipe relit chaque message avant l'envoi ----- */
  async "assistant.scan"(me) {
    needTeam(me);
    return await scan();
  },
  async "assistant.send"(me, b) {
    needTeam(me);
    const r = await sendDraft(String(b.id), me.id, txt(b.subject, 200), txt(b.body, 5000));
    if ("error" in r) throw new Refus(r.error);
    return r;
  },
  async "assistant.ignore"(me, b) {
    needTeam(me);
    await run("update ai_drafts set status = 'ignore', sent_at = ?, sent_by = ? where id = ? and status = 'brouillon'", [now(), me.id, String(b.id)]);
  },
  async "assistant.restore"(me, b) {
    needTeam(me);
    await run("update ai_drafts set status = 'brouillon', sent_at = null, sent_by = null where id = ? and status = 'ignore'", [String(b.id)]);
  },
  async "ticket.resolve"(me, b) {
    const t = await ticketAllowed(me, b.id);
    await run("update tickets set status = 'resolu' where id = ?", [t.id]);
  },

  /* ----- Profil (le rôle et l'e-mail ne sont jamais modifiables ici) ----- */
  async "profile.update"(me, b) {
    await run("update profiles set full_name = ?, company = ?, phone = ? where id = ?", [txt(b.full_name, 100), txt(b.company, 100), txt(b.phone, 30), me.id]);
  },
  async "profile.avatar"(me, b) {
    const data = typeof b.data === "string" ? b.data : "";
    if (data && (!/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(data) || data.length > 150_000)) throw new Refus("Cette image ne peut pas être utilisée");
    await run("update profiles set avatar = ? where id = ?", [data || null, me.id]);
  },
  async "profile.notif"(me, b) {
    const col = b.key === "notif_wa" ? "notif_wa" : b.key === "notif_mail" ? "notif_mail" : null;
    if (!col) throw new Refus("Préférence inconnue");
    await run(`update profiles set ${col} = ? where id = ?`, [b.value ? 1 : 0, me.id]);
  },

  /* ----- Demandes du site (équipe) ----- */
  async "lead.status"(me, b) {
    needTeam(me);
    const status = ["nouveau", "contacte", "converti"].includes(String(b.status)) ? String(b.status) : null;
    if (!status) throw new Refus("Statut invalide");
    await run("update leads set status = ? where id = ?", [status, String(b.id)]);
  },
  // Corbeille des demandes : on peut les restaurer, puis les supprimer définitivement depuis la corbeille.
  async "lead.trash"(me, b) {
    needTeam(me);
    const ids = idList(b.ids);
    const r = await run(`update leads set deleted_at = ? where id in (${ids.map(() => "?").join(",")}) and deleted_at is null`, [now(), ...ids]);
    return { count: r.rowsAffected };
  },
  async "lead.restore"(me, b) {
    needTeam(me);
    const ids = idList(b.ids);
    const r = await run(`update leads set deleted_at = null where id in (${ids.map(() => "?").join(",")})`, ids);
    return { count: r.rowsAffected };
  },
  async "lead.purge"(me, b) {
    needTeam(me);
    const ids = idList(b.ids);
    const r = await run(`delete from leads where id in (${ids.map(() => "?").join(",")}) and deleted_at is not null`, ids);
    return { count: r.rowsAffected };
  },

  /* ----- Clients (équipe) : modifier, corbeille, restauration, suppression définitive ----- */
  async "client.update"(me, b) {
    needTeam(me);
    const c = await one<{ id: string }>("select id from profiles where id = ? and role = 'client'", [String(b.id)]);
    if (!c) throw new Refus("Client introuvable");
    const email = txt(b.email, 200).toLowerCase();
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) throw new Refus("Adresse e-mail invalide");
    if (email && (await one("select id from profiles where lower(email) = ? and id <> ?", [email, c.id]))) throw new Refus("Cette adresse e-mail est déjà utilisée par un autre espace");
    await run("update profiles set full_name = ?, company = ?, phone = ?, email = ? where id = ?", [txt(b.full_name, 100), txt(b.company, 100), txt(b.phone, 30), email, c.id]);
  },
  async "client.trash"(me, b) {
    needTeam(me);
    const ids = idList(b.ids);
    const marks = ids.map(() => "?").join(",");
    const r = await run(`update profiles set deleted_at = ? where id in (${marks}) and role = 'client' and deleted_at is null`, [now(), ...ids]);
    await run(`update subscriptions set status = 'pause' where client_id in (${marks}) and status = 'actif'`, ids); // plus de facture ; à reprendre à la main après restauration
    await run(`delete from sessions where user_id in (${marks})`, ids); // déconnecte les clients mis à la corbeille
    return { count: r.rowsAffected };
  },
  async "client.restore"(me, b) {
    needTeam(me);
    const ids = idList(b.ids);
    const r = await run(`update profiles set deleted_at = null where id in (${ids.map(() => "?").join(",")}) and role = 'client'`, ids);
    return { count: r.rowsAffected };
  },
  async "client.purge"(me, b) {
    needTeam(me);
    // Seuls les clients déjà dans la corbeille peuvent être supprimés définitivement.
    const rows = await all<{ id: string; email: string }>(
      `select id, email from profiles where id in (${idList(b.ids).map(() => "?").join(",")}) and role = 'client' and deleted_at is not null`,
      idList(b.ids),
    );
    if (!rows.length) return { count: 0 };
    const ids = rows.map((r) => r.id);
    const m = ids.map(() => "?").join(",");
    const q = (sql: string, args: InValue[] = ids) => ({ sql, args });
    await db().batch([
      // L'argent déjà encaissé reste dans la comptabilité, sous forme d'entrée du journal.
      q(`insert into ledger(id, kind, amount, category, label, method, date, client_id, note, recurring, created_at, created_by)
         select 'pay-' || p.id, 'entree', p.amount, 'Paiement client', coalesce(i.number, 'Facture') || ' · ' || coalesce(nullif(pr.company, ''), nullif(pr.full_name, ''), pr.email, 'Client supprimé'),
                p.method, substr(coalesce(p.verified_at, p.created_at), 1, 10), null, 'Client supprimé de la plateforme', 0, ?, ?
         from payments p left join invoices i on i.id = p.invoice_id left join profiles pr on pr.id = p.client_id
         where p.status = 'verifie' and p.client_id in (${m})`, [now(), me.id, ...ids]),
      q(`delete from messages where ticket_id in (select id from tickets where client_id in (${m}))`),
      q(`delete from tickets where client_id in (${m})`),
      q(`delete from deliverables where project_id in (select id from projects where client_id in (${m}))`),
      q(`delete from project_events where project_id in (select id from projects where client_id in (${m}))`),
      q(`delete from payments where client_id in (${m})`),
      q(`delete from invoices where client_id in (${m})`),
      q(`delete from subscriptions where client_id in (${m})`),
      q(`delete from quotes where client_id in (${m})`),
      q(`delete from projects where client_id in (${m})`),
      q(`delete from sessions where user_id in (${m})`),
      q(`delete from login_codes where target in (${m})`, rows.map((r) => `mail:${r.email}`)),
      q(`delete from profiles where id in (${m})`),
    ], "write");
    return { count: ids.length };
  },

  /* ----- Devis ----- */
  async "quote.request"(me, b) {
    const lines = catalogLines(b.lines);
    const number = await nextNumber("DEV");
    await run("insert into quotes(id, number, client_id, status, lines, created_at) values (?,?,?,?,?,?)", [uid(), number, me.id, "demande", JSON.stringify(lines), now()]);
    return { number };
  },
  async "quote.create"(me, b) {
    needTeam(me);
    const lines = firmLines(b.lines);
    if (!(await one("select id from profiles where id = ?", [String(b.client)]))) throw new Refus("Client introuvable");
    const number = await nextNumber("DEV");
    await run("insert into quotes(id, number, client_id, status, lines, created_at, sent_at) values (?,?,?,?,?,?,?)", [uid(), number, String(b.client), "a_signer", lines, now(), now()]);
  },
  // Prépare une demande, ou modifie et renvoie un devis pas encore signé (prix ajusté, devis expiré ou refusé).
  async "quote.revise"(me, b) {
    needTeam(me);
    const r = await run("update quotes set lines = ?, status = 'a_signer', sent_at = ?, note = '' where id = ? and status <> 'signe'", [firmLines(b.lines), now(), String(b.id)]);
    if (!r.rowsAffected) throw new Refus("Devis introuvable ou déjà signé");
  },
  async "quote.status"(me, b) {
    needTeam(me);
    if (b.status !== "refuse") throw new Refus("Statut invalide");
    const r = await run("update quotes set status = 'refuse' where id = ? and status = 'demande'", [String(b.id)]);
    if (!r.rowsAffected) throw new Refus("Cette demande a déjà été traitée");
  },
  // Le client ne donne pas suite à un devis envoyé.
  async "quote.decline"(me, b) {
    const r = await run("update quotes set status = 'refuse', note = ? where id = ? and client_id = ? and status = 'a_signer'", [txt(b.reason, 300), String(b.id), me.id]);
    if (!r.rowsAffected) throw new Refus("Devis introuvable ou déjà traité");
  },
  async "quote.sign"(me, b) {
    const signer = txt(b.signer, 100);
    if (signer.length < 2) throw new Refus("Signature manquante");
    const q = await one<{ id: string; number: string; client_id: string; lines: string; status: string; sent_at: string | null; created_at: string }>(
      "select id, number, client_id, lines, status, sent_at, created_at from quotes where id = ? and client_id = ? and status = 'a_signer'",
      [String(b.id), me.id],
    );
    if (!q) throw new Refus("Devis introuvable ou déjà signé");

    if (quoteExpired(q)) throw new Refus(`Ce devis a dépassé ses ${QUOTE_VALID_DAYS} jours de validité. Demandez-nous de le renouveler.`);
    // Le client signe la version qu'il a sous les yeux : si l'équipe l'a modifiée entre-temps, il doit la relire.
    if (String(b.sent ?? "") !== (q.sent_at ?? "")) throw new Refus("Ce devis vient d'être modifié. Actualisez la page et relisez-le avant de signer.");

    const plan = quotePlan(JSON.parse(q.lines) as FullLine[]);
    const sub = quoteSubscription(JSON.parse(q.lines) as FullLine[]);
    const company = me.company || me.full_name || me.email || me.phone;
    const pid = plan.once > 0 ? uid() : null;
    const invoice = plan.first > 0 ? await nextNumber("FAC") : null;
    const at = now(), sig = uid();
    // Tout ou rien : signature, projet et facture d'acompte sont enregistrés ensemble. La signature ne passe que si le devis
    // est encore « à signer » dans cette version ; la suite ne s'écrit que si c'est bien cette signature qui est passée.
    const mine = "exists (select 1 from quotes where id = ? and note = ?)";
    const res = await db().batch([
      { sql: "update quotes set status = 'signe', signer = ?, signed_at = ?, project_id = ?, note = ? where id = ? and status = 'a_signer' and coalesce(sent_at, '') = ?", args: [signer, at, pid, sig, q.id, q.sent_at ?? ""] },
      ...(pid ? [
        // Pas de date de livraison avant l'acompte : elle est calculée quand il est reçu.
        { sql: `insert into projects(id, client_id, name, start_date, eta, created_at) select ?,?,?,?,null,? where ${mine}`, args: [pid, q.client_id, `${plan.main} · ${company}`, todayISO(), at, q.id, sig] },
        { sql: `insert into project_events(id, project_id, body, created_at) select ?,?,?,? where ${mine}`, args: [uid(), pid, `Devis ${q.number} signé en ligne`, at, q.id, sig] },
      ] : []),
      ...(invoice ? [{
        sql: `insert into invoices(id, number, client_id, quote_id, kind, label, amount, due, created_at) select ?,?,?,?,'acompte',?,?,?,? where ${mine}`,
        args: [uid(), invoice, q.client_id, q.id, plan.once > 0 ? `Acompte 50 % · ${plan.main}${plan.month > 0 ? " + 1er mois" : ""}` : "Abonnement · 1er mois", plan.first, addDays(7), at, q.id, sig],
      }] : []),
      ...(sub ? [{
        sql: `insert into subscriptions(id, client_id, quote_id, project_id, label, amount, created_at) select ?,?,?,?,?,?,? where ${mine}`,
        args: [uid(), q.client_id, q.id, pid, sub.label, sub.amount, at, q.id, sig],
      }] : []),
      { sql: "update quotes set note = '' where id = ? and note = ?", args: [q.id, sig] },
    ], "write");
    if (!res[0].rowsAffected) throw new Refus("Ce devis vient d'être modifié ou signé. Actualisez la page.");
  },

  /* ----- Factures (équipe) ----- */
  async "invoice.create"(me, b) {
    needTeam(me);
    const label = txt(b.label, 200);
    const amount = Math.round(Number(b.amount));
    if (!Number.isFinite(amount) || amount < MIN_PAYMENT || amount > 1_000_000_000) throw new Refus(`Le montant doit être d'au moins ${MIN_PAYMENT} FCFA.`);
    const due = /^\d{4}-\d{2}-\d{2}$/.test(String(b.due)) ? String(b.due) : addDays(7);
    if (!label) throw new Refus("Libellé manquant");
    if (!(await one("select id from profiles where id = ?", [String(b.client)]))) throw new Refus("Client introuvable");
    await run("insert into invoices(id, number, client_id, label, amount, due, created_at) values (?,?,?,?,?,?,?)", [uid(), await nextNumber("FAC"), String(b.client), label, amount, due, now()]);
  },
  // Une facture n'est jamais effacée : elle reste dans la liste, annulée, avec son motif.
  async "invoice.cancel"(me, b) {
    needTeam(me);
    const reason = txt(b.reason, 200);
    if (reason.length < 3) throw new Refus("Indiquez le motif : le client le verra.");
    const refusal = await cancelInvoice(String(b.id), reason);
    if (refusal) throw new Refus(refusal);
  },
  async "invoice.restore"(me, b) {
    needTeam(me);
    if (!(await restoreInvoice(String(b.id)))) throw new Refus("Cette facture n'est pas annulée.");
  },

  /* ----- Abonnements ----- */
  async "sub.start"(me, b) {
    needTeam(me);
    const next = String(b.next);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(next) || Number.isNaN(Date.parse(next)) || next < todayISO() || next > addDays(366)) throw new Refus("Choisissez une date à partir d'aujourd'hui, dans l'année.");
    // Sinon la facturation se remettrait aussitôt en pause, alors que le client vient d'être prévenu de la reprise.
    const late = await lateMonths(String(b.id));
    if (late >= MAX_LATE) throw new Refus(`Ce client doit encore ${late} mensualités. Enregistrez ses paiements ou annulez ces factures, puis reprenez l'abonnement.`);
    if (!(await startSubscription(String(b.id), next))) throw new Refus("Cet abonnement est déjà actif ou terminé.");
  },
  // Sans engagement : le client arrête quand il veut, l'équipe aussi.
  async "sub.stop"(me, b) {
    const team = me.role === "equipe";
    if (!(await stopSubscription(String(b.id), team ? "equipe" : "client", team ? undefined : me.id))) throw new Refus("Abonnement introuvable, pas encore commencé ou déjà arrêté.");
  },

  /* ----- Paiements ----- */
  // Seul le client signale un dépôt (transfert Orange Money / MTN MoMo, virement) avec la référence de la transaction.
  // L'équipe retrouve la transaction dans ses relevés, puis confirme ou refuse.
  async "payment.declare"(me, b) {
    if (me.role === "equipe") throw new Refus("Seul le client peut signaler un dépôt.");
    const inv = await one<{ client_id: string }>("select client_id from invoices where id = ?", [String(b.invoice)]);
    if (!inv || inv.client_id !== me.id) throw new Refus("Facture introuvable");
    const method = DEPOSIT_METHODS.find((m) => m === b.method);
    if (!method) throw new Refus("Choisissez comment vous avez envoyé l'argent.");
    const reference = txt(b.reference, 80).replace(/\s+/g, " ").trim();
    if (reference.length < 4) throw new Refus("Indiquez la référence de la transaction (le code reçu par SMS ou sur l'avis de virement).");
    // Une même transaction ne peut servir qu'une fois.
    if (await one("select id from payments where lower(reference) = lower(?) and status <> 'refuse'", [reference])) throw new Refus("Cette référence de transaction a déjà été signalée.");
    await checkAmount(String(b.invoice), Math.round(Number(b.amount)), true);
    // Référence refusée puis renvoyée : la base n'accepte chaque référence qu'une fois, on libère donc celle du refus (gardé dans l'historique).
    await run("update payments set reference = reference || ' (refusé ' || substr(id, 1, 8) || ')' where lower(reference) = lower(?) and status = 'refuse'", [reference]);
    await addPayment({ invoiceId: String(b.invoice), clientId: me.id, amount: Math.round(Number(b.amount)), method, channel: "manuel", reference, note: txt(b.note, 300) });
  },
  // L'équipe a retrouvé la transaction dans son système : l'argent est arrivé.
  async "payment.verify"(me, b) {
    needTeam(me);
    const p = await one<{ invoice_id: string; amount: number }>("select invoice_id, amount from payments where id = ? and status = 'en_attente' and channel = 'manuel'", [String(b.id)]);
    if (!p) throw new Refus("Paiement introuvable ou déjà traité");
    // Double contrôle : l'équipe recopie le montant lu dans son relevé, il doit être identique à celui signalé.
    if (Math.round(Number(b.received)) !== Number(p.amount)) throw new Refus("Le montant de votre relevé ne correspond pas à celui signalé par le client. Ne confirmez pas : refusez ce dépôt et écrivez au client.");
    // L'argent est arrivé : on l'enregistre même si la facture a été réglée autrement entre-temps (l'équipe est alors alertée du trop-perçu).
    await markVerified(String(b.id), me.id);
  },
  // Espèces remises en main propre : l'équipe les enregistre, le client reçoit son reçu.
  async "payment.cash"(me, b) {
    needTeam(me);
    const inv = await one<{ client_id: string }>("select client_id from invoices where id = ?", [String(b.invoice)]);
    if (!inv) throw new Refus("Facture introuvable");
    const idem = String(b.idem || "");
    if (!/^[\w-]{8,64}$/.test(idem)) throw new Refus("Demande invalide. Rechargez la page puis réessayez.");
    if (await one("select id from payments where client_id = ? and idem = ?", [inv.client_id, idem])) throw new Refus("Ce paiement est déjà enregistré.");
    const amount = Math.round(Number(b.amount));
    await checkAmount(String(b.invoice), amount);
    const id = await addPayment({ invoiceId: String(b.invoice), clientId: inv.client_id, amount, method: "Espèces", channel: "manuel", note: txt(b.note, 300), idem });
    await markVerified(id, me.id);
  },
  // La transaction n'apparaît pas dans le système : le dépôt n'est pas arrivé.
  async "payment.reject"(me, b) {
    needTeam(me);
    await markRefused(String(b.id), me.id);
  },

  /* ----- Comptabilité (équipe) ----- */
  // Ajoute ou modifie une opération (entrée ou dépense).
  async "ledger.save"(me, b) {
    needTeam(me);
    const kind = (b.kind === "entree" ? "entree" : b.kind === "sortie" ? "sortie" : "") as LedgerKind | "";
    if (!kind) throw new Refus("Choisissez entrée ou dépense.");
    const amount = Math.round(Number(String(b.amount ?? "").replace(/[\s  ]/g, "")));
    if (!Number.isFinite(amount) || amount < 1 || amount > 10_000_000_000) throw new Refus("Indiquez un montant valide.");
    const category = txt(b.category, 60);
    if (!isCategory(kind, category)) throw new Refus("Choisissez une catégorie.");
    const label = txt(b.label, 200);
    if (!label) throw new Refus("Décrivez l'opération en quelques mots.");
    const method = (ACCOUNTS as readonly string[]).includes(String(b.method)) ? String(b.method) : "Espèces";
    const date = /^\d{4}-\d{2}-\d{2}$/.test(String(b.date)) ? String(b.date) : todayISO();
    const client = b.client ? String(b.client) : null;
    if (client && !(await one("select id from profiles where id = ? and role = 'client'", [client]))) throw new Refus("Client introuvable");
    const args = [kind, amount, category, label, method, date, client, txt(b.note, 500), b.recurring ? 1 : 0];
    if (b.id) {
      const r = await run("update ledger set kind = ?, amount = ?, category = ?, label = ?, method = ?, date = ?, client_id = ?, note = ?, recurring = ? where id = ?", [...args, String(b.id)]);
      if (!r.rowsAffected) throw new Refus("Opération introuvable");
    } else {
      await run("insert into ledger(kind, amount, category, label, method, date, client_id, note, recurring, id, created_at, created_by) values (?,?,?,?,?,?,?,?,?,?,?,?)", [...args, uid(), now(), me.id]);
    }
  },
  async "ledger.delete"(me, b) {
    needTeam(me);
    const r = await run("delete from ledger where id = ?", [String(b.id)]);
    if (!r.rowsAffected) throw new Refus("Opération introuvable");
  },
  // Charges fixes : recopie ce mois-ci chaque dépense marquée « tous les mois » qui n'y est pas encore.
  async "ledger.recur"(me) {
    needTeam(me);
    const month = todayISO().slice(0, 7);
    const rows = await all<{ kind: string; amount: number; category: string; label: string; method: string; note: string }>(
      `select l.kind, l.amount, l.category, l.label, l.method, l.note from ledger l
       where l.recurring = 1 and substr(l.date, 1, 7) < ?
         and l.date = (select max(x.date) from ledger x where x.recurring = 1 and x.label = l.label and x.category = l.category)
         and not exists (select 1 from ledger y where y.label = l.label and y.category = l.category and substr(y.date, 1, 7) = ?)
       group by l.label, l.category`,
      [month, month],
    );
    for (const r of rows) {
      await run("insert into ledger(id, kind, amount, category, label, method, date, client_id, note, recurring, created_at, created_by) values (?,?,?,?,?,?,?,null,?,1,?,?)",
        [uid(), r.kind, r.amount, r.category, r.label, r.method, todayISO(), r.note, now(), me.id]);
    }
    return { count: rows.length };
  },
};
