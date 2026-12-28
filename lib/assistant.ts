// Assistant IA : repère les clients à qui il faut écrire (facture en retard, devis en attente…),
// rédige un message avec Claude et l'envoie automatiquement (espace client + e-mail).
// Chaque envoi reste visible par l'équipe dans la rubrique « Assistant IA ». Côté serveur uniquement.
import Anthropic from "@anthropic-ai/sdk";
import { all, now, one, run, todayISO, uid } from "./db";
import { notifyTeam, notifyUser } from "./notify";
import { STAGES, fcfa, quoteExpired } from "./platform";
import { site } from "./data";

export type Kind = "facture_retard" | "facture_echeance" | "devis_attente" | "validation_attente" | "suivi_livraison";

export const KIND_LABEL: Record<Kind, string> = {
  facture_retard: "Facture en retard",
  facture_echeance: "Échéance proche",
  devis_attente: "Devis non signé",
  validation_attente: "Élément à valider",
  suivi_livraison: "Prise de nouvelles",
};

export type Draft = {
  id: string; client_id: string; kind: Kind; ref_key: string; facts: string; subject: string; body: string;
  status: "brouillon" | "envoye" | "ignore"; by_ai: number; created_at: string; sent_at: string | null; sent_by: string | null;
};

const MODEL = "claude-opus-5-5";
const SCAN_EVERY_H = 6; // analyse automatique au plus toutes les 6 heures
const MAX_PER_SCAN = 8; // garde-fou sur le coût

const DAY = 86_400_000;
const daysSince = (iso: string) => Math.floor((Date.now() - Date.parse(iso)) / DAY);
const frDate = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "numeric", month: "long", year: "numeric" });

type Client = { id: string; email: string; full_name: string; company: string; phone: string; notif_mail: number };
type Info = { ref: string; detail?: string; left?: string; due?: string; days?: number };
type Reason = { client: Client; kind: Kind; key: string; repeatDays: number; facts: string[]; info: Info };

/* ---------- 1. Les raisons d'écrire, lues dans la base ---------- */
async function findReasons(): Promise<Reason[]> {
  const today = todayISO();
  const clients = await all<Client>("select id, email, full_name, company, phone, notif_mail from profiles where role = 'client' and deleted_at is null");
  const byId = new Map(clients.map((c) => [c.id, c]));
  const out: Reason[] = [];
  const add = (clientId: string, kind: Kind, ref: string, repeatDays: number, facts: string[], info: Info) => {
    const client = byId.get(clientId);
    if (client) out.push({ client, kind, key: `${kind}:${ref}`, repeatDays, facts, info });
  };

  // Factures : en retard (relance au plus une fois par semaine) ou échéance dans les 3 jours (un seul rappel).
  const invoices = await all<{ id: string; number: string; client_id: string; label: string; amount: number; due: string; status: string; paid: number }>(
    `select i.id, i.number, i.client_id, i.label, i.amount, i.due, i.status,
       coalesce((select sum(p.amount) from payments p where p.invoice_id = i.id and p.status = 'verifie'), 0) as paid
     from invoices i where i.status = 'a_payer'`,
  );
  for (const i of invoices) {
    const left = Number(i.amount) - Number(i.paid);
    if (left <= 0) continue;
    const base = [`Facture ${i.number} : ${i.label}`, `Montant : ${fcfa(Number(i.amount))}`, `Reste à payer : ${fcfa(left)}`, `Échéance : ${frDate(i.due)}`];
    const info = { ref: i.number, detail: i.label, left: fcfa(left), due: frDate(i.due), days: daysSince(i.due) };
    if (i.due < today) add(i.client_id, "facture_retard", i.id, 7, [...base, `En retard de ${daysSince(i.due)} jour(s)`], info);
    else if (Date.parse(i.due) - Date.parse(today) <= 3 * DAY) add(i.client_id, "facture_echeance", i.id, 0, base, info);
  }

  // Devis envoyés mais pas signés depuis 5 jours (rappel tous les 10 jours).
  const quotes = await all<{ id: string; number: string; client_id: string; status: string; sent_at: string | null; created_at: string }>("select id, number, client_id, status, sent_at, created_at from quotes where status = 'a_signer'");
  for (const q of quotes) {
    if (quoteExpired(q)) continue; // plus signable : inutile de relancer le client
    const sent = q.sent_at || q.created_at;
    const d = daysSince(sent);
    if (d >= 5) add(q.client_id, "devis_attente", q.id, 10, [`Devis ${q.number}`, `Envoyé le ${frDate(sent)}, il y a ${d} jours`, "Il se signe en ligne depuis l'espace client"], { ref: q.number, days: d });
  }

  // Éléments de projet à valider depuis 4 jours (rappel toutes les semaines).
  const dels = await all<{ id: string; name: string; created_at: string; client_id: string; project: string }>(
    "select d.id, d.name, d.created_at, p.client_id, p.name as project from deliverables d join projects p on p.id = d.project_id where d.status = 'a_valider'",
  );
  for (const d of dels) {
    const n = daysSince(d.created_at);
    if (n >= 4) add(d.client_id, "validation_attente", d.id, 7, [`Projet : ${d.project}`, `Élément à valider : ${d.name}`, `Proposé il y a ${n} jours`], { ref: d.project, detail: d.name, days: n });
  }

  // Projets en ligne sans nouvelles depuis 30 jours : prise de nouvelles (au plus tous les 90 jours).
  const projects = await all<{ id: string; name: string; client_id: string; stage: number; last: string }>(
    "select p.id, p.name, p.client_id, p.stage, coalesce((select max(e.created_at) from project_events e where e.project_id = p.id), p.created_at) as last from projects p where p.stage >= 4",
  );
  for (const p of projects) {
    const n = daysSince(p.last);
    if (n >= 30) add(p.client_id, "suivi_livraison", p.id, 90, [`Projet : ${p.name}`, `Étape : ${STAGES[Number(p.stage)] ?? "En ligne"}`, `Dernière nouvelle il y a ${n} jours`], { ref: p.name, days: n });
  }
  return out;
}

/** Une raison déjà traitée récemment (ou dont le brouillon attend encore) ne crée pas de nouveau message. */
async function alreadyHandled(r: Reason) {
  const last = await one<{ status: string; created_at: string }>("select status, created_at from ai_drafts where ref_key = ? order by created_at desc limit 1", [r.key]);
  if (!last) return false;
  if (last.status === "brouillon") return true;
  return r.repeatDays === 0 || daysSince(last.created_at) < r.repeatDays;
}

/* ---------- 2. La rédaction ---------- */
const SYSTEM = `Tu rédiges, pour l'agence web Euliorix (Cameroun), de courts messages à ses clients. Ils partent automatiquement, sans relecture humaine : ils s'affichent dans l'espace client et sont envoyés par e-mail. Reste donc strictement factuel.

Règles :
- Français, vouvoiement, ton chaleureux et professionnel, jamais insistant ni culpabilisant.
- 3 à 6 phrases au total. Pas de liste à puces, pas de markdown, pas d'emoji.
- Commence par « Bonjour » suivi du prénom ou du nom de l'entreprise si on le connaît.
- Donne les faits utiles (numéro, montant, date) exactement comme ils sont fournis : n'invente aucun chiffre, aucune date, aucune promesse ni remise.
- Termine par une invitation claire (payer, signer, valider ou répondre depuis l'espace client) et propose de répondre à ce message en cas de question.
- Signe « L'équipe Euliorix ».
- L'objet tient en moins de 70 caractères.`;

const PURPOSE: Record<Kind, string> = {
  facture_retard: "Relancer poliment pour une facture dont l'échéance est passée, et rappeler qu'il peut payer en ligne (Orange Money, MTN MoMo) ou en plusieurs fois depuis son espace.",
  facture_echeance: "Rappeler gentiment que l'échéance d'une facture approche et qu'il peut payer en ligne depuis son espace.",
  devis_attente: "Demander s'il a pu lire le devis, proposer de répondre à ses questions et rappeler qu'il se signe en ligne.",
  validation_attente: "Rappeler qu'un élément de son projet attend sa validation (ou ses demandes de modification) pour que le projet avance.",
  suivi_livraison: "Prendre des nouvelles après la mise en ligne : tout fonctionne-t-il bien, a-t-il besoin d'une évolution ou d'aide ?",
};

const nameOf = (c: Client) => c.full_name || c.company || "";

let anthropic: Anthropic | null = null;
export const aiEnabled = () => Boolean(process.env.ANTHROPIC_API_KEY);

async function writeWithClaude(r: Reason): Promise<{ subject: string; body: string } | null> {
  if (!aiEnabled()) return null;
  anthropic ??= new Anthropic();
  const facts = [`Client : ${nameOf(r.client) || "inconnu"}${r.client.company && r.client.full_name ? ` (${r.client.company})` : ""}`, ...r.facts].join("\n");
  try {
    const res = await anthropic.beta.messages.create({
      model: MODEL,
      max_tokens: 4000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      system: SYSTEM,
      output_config: {
        effort: "low",
        format: {
          type: "json_schema",
          schema: {
            type: "object",
            properties: { subject: { type: "string" }, body: { type: "string" } },
            required: ["subject", "body"],
            additionalProperties: false,
          },
        },
      },
      messages: [{ role: "user", content: `But du message : ${PURPOSE[r.kind]}\n\nFaits :\n${facts}` }],
    });
    if (res.stop_reason === "refusal") return null;
    const text = res.content.find((b) => b.type === "text");
    if (!text || text.type !== "text") return null;
    const j = JSON.parse(text.text) as { subject?: string; body?: string };
    if (!j.subject?.trim() || !j.body?.trim()) return null;
    return { subject: j.subject.trim().slice(0, 120), body: j.body.trim().slice(0, 3000) };
  } catch (e) {
    if (e instanceof Anthropic.AuthenticationError) console.error("[assistant] clé ANTHROPIC_API_KEY refusée");
    else if (e instanceof Anthropic.RateLimitError) console.error("[assistant] limite de débit atteinte");
    else if (e instanceof Anthropic.APIError) console.error("[assistant] API", e.status, e.message);
    else console.error("[assistant]", e);
    return null;
  }
}

/** Texte de secours, si l'IA n'est pas configurée ou ne répond pas : l'équipe peut le retoucher avant l'envoi. */
function template(r: Reason): { subject: string; body: string } {
  const hi = `Bonjour${nameOf(r.client) ? ` ${nameOf(r.client)}` : ""},`;
  const i = r.info;
  const end = "N'hésitez pas à répondre à ce message si vous avez la moindre question.\n\nL'équipe Euliorix";
  switch (r.kind) {
    case "facture_retard":
      return { subject: `Rappel : facture ${i.ref} à régler`, body: `${hi}\n\nSauf erreur de notre part, la facture ${i.ref} (${i.detail}) devait être réglée le ${i.due}. Il reste ${i.left} à payer. Vous pouvez la régler en ligne depuis votre espace client, par Orange Money ou MTN MoMo, et même en plusieurs fois.\n\n${end}` };
    case "facture_echeance":
      return { subject: `Facture ${i.ref} : échéance le ${i.due}`, body: `${hi}\n\nPetit rappel : la facture ${i.ref} (${i.detail}) arrive à échéance le ${i.due}. Il reste ${i.left} à payer. Vous pouvez la régler en ligne depuis votre espace client, par Orange Money ou MTN MoMo.\n\n${end}` };
    case "devis_attente":
      return { subject: `Votre devis ${i.ref} vous attend`, body: `${hi}\n\nAvez-vous pu prendre connaissance de votre devis ${i.ref} ? Nous restons disponibles pour en parler ou l'ajuster. Lorsqu'il vous convient, il se signe en ligne en quelques secondes depuis votre espace client.\n\n${end}` };
    case "validation_attente":
      return { subject: "Un élément de votre projet attend votre avis", body: `${hi}\n\n« ${i.detail} » (projet ${i.ref}) attend votre validation dans votre espace client. Vous pouvez le valider ou nous indiquer les modifications souhaitées : votre retour nous permet d'avancer.\n\n${end}` };
    case "suivi_livraison":
      return { subject: "Des nouvelles de votre projet ?", body: `${hi}\n\nVotre projet ${i.ref} est en ligne depuis un moment et nous voulions prendre de vos nouvelles. Tout fonctionne-t-il comme vous le souhaitez ? Si vous avez besoin d'une évolution ou d'un coup de main, nous sommes là.\n\n${end}` };
  }
}

/* ---------- 3. Analyse : crée les brouillons ---------- */
export async function scan(): Promise<{ created: number; sent: number; skipped: number }> {
  await run("insert into counters(name, value) values ('assistant_scan', ?) on conflict(name) do update set value = excluded.value", [Math.floor(Date.now() / 1000)]);
  const reasons = await findReasons();
  let created = 0, sent = 0, skipped = 0;
  for (const r of reasons) {
    if (created >= MAX_PER_SCAN) { skipped++; continue; }
    if (await alreadyHandled(r)) continue;
    const ai = await writeWithClaude(r);
    const msg = ai ?? template(r);
    const id = uid();
    await run(
      "insert into ai_drafts(id, client_id, kind, ref_key, facts, subject, body, status, by_ai, created_at) values (?,?,?,?,?,?,?,'brouillon',?,?)",
      [id, r.client.id, r.kind, r.key, r.facts.join("\n"), msg.subject, msg.body, ai ? 1 : 0, now()],
    );
    created++;
    // Envoi automatique, sans validation. En cas d'échec, le message reste « en attente » dans la rubrique.
    const res = await sendDraft(id, "assistant", msg.subject, msg.body).catch((e) => ({ error: String(e) }));
    if (!("error" in res)) sent++;
  }
  if (created) {
    const failed = created - sent;
    await notifyTeam("assistant", `${sent} message${sent > 1 ? "s" : ""} envoyé${sent > 1 ? "s" : ""} par l'assistant`, failed ? `${failed} en attente : à vérifier dans la rubrique Assistant IA.` : "Retrouvez-les dans la rubrique Assistant IA.", "assistant");
  }
  return { created, sent, skipped };
}

let running: Promise<unknown> | null = null;
/** Analyse automatique, déclenchée quand l'équipe ouvre son espace : au plus toutes les 6 heures. */
export async function maybeScan() {
  if (running) return;
  const last = await one<{ value: number }>("select value from counters where name = 'assistant_scan'");
  if (last && Date.now() / 1000 - Number(last.value) < SCAN_EVERY_H * 3600) return;
  running = scan().catch((e) => console.error("[assistant]", e)).finally(() => (running = null));
}

/* ---------- 4. Envoi après validation ---------- */
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

/** E-mail à un client, avec un lien vers son espace. */
export async function sendMail(to: string, subject: string, body: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !to) return false;
  const from = process.env.AUTH_EMAIL_FROM || process.env.DEVIS_EMAIL_FROM || "Euliorix <contact@euliorix.com>";
  const link = `${process.env.SITE_URL || site.url}/espace-client#mon-espace`;
  const html = `<div style="font-family:sans-serif;max-width:560px;margin:auto;padding:24px;color:#1a0b1f;line-height:1.6">
<p style="margin:0 0 20px"><b style="color:#5F1D6D;font-size:18px">Euliorix</b></p>
${body.split(/\n{2,}/).map((p) => `<p style="margin:0 0 14px">${esc(p).replace(/\n/g, "<br>")}</p>`).join("")}
<p style="margin:24px 0"><a href="${link}" style="background:#5F1D6D;color:#fff;text-decoration:none;padding:12px 20px;border-radius:10px;font-weight:bold;display:inline-block">Ouvrir mon espace client</a></p>
<p style="color:#888;font-size:12px">Vous pouvez répondre à ce message depuis votre espace client, rubrique Messages.</p></div>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [to], subject, html, text: `${body}\n\nVotre espace client : ${link}` }),
  });
  if (!res.ok) console.error("[assistant] Resend", res.status, await res.text());
  return res.ok;
}

/** Envoie un brouillon validé : message dans l'espace client (rubrique Messages), notification, et e-mail si le client l'accepte. */
export async function sendDraft(id: string, by: string, subject: string, body: string) {
  const d = await one<Draft>("select * from ai_drafts where id = ? and status = 'brouillon'", [id]);
  if (!d) return { error: "Ce message a déjà été traité." };
  subject = subject.trim().slice(0, 200) || d.subject;
  body = body.trim().slice(0, 5000) || d.body;
  const c = await one<Client>("select id, email, full_name, company, phone, notif_mail from profiles where id = ? and deleted_at is null", [d.client_id]);
  if (!c) return { error: "Ce client n'existe plus." };
  const ticket = uid();
  await run("insert into tickets(id, client_id, subject, status, created_at) values (?,?,?,'ouvert',?)", [ticket, c.id, subject, now()]);
  await run("insert into messages(id, ticket_id, author_id, from_team, body, created_at) values (?,?,?,1,?,?)", [uid(), ticket, by, body, now()]);
  await run("update ai_drafts set status = 'envoye', subject = ?, body = ?, sent_at = ?, sent_by = ? where id = ?", [subject, body, now(), by, id]);
  await notifyUser(c.id, "support", "Nouveau message de l'équipe Euliorix", subject, "support");
  const mailed = Number(c.notif_mail) === 1 ? await sendMail(c.email, subject, body).catch(() => false) : false;
  return { mailed };
}
