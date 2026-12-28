// Notifications de l'espace : une ligne par destinataire, lue ou non. Côté serveur uniquement.
// Chaque notification est rattachée à une rubrique du menu, ce qui donne les compteurs à côté de chaque rubrique.
import { all, now, one, run, uid } from "./db";

export type Section = "demandes" | "clients" | "projets" | "devis" | "factures" | "support" | "assistant" | "dash";

export type Notification = { id: string; section: Section; title: string; body: string; link: string; created_at: string; read_at: string | null };

/** Envoie une notification à une personne. Une erreur ici ne doit jamais bloquer l'action principale. */
export async function notifyUser(userId: string, section: Section, title: string, body = "", link = "") {
  try {
    await run(
      "insert into notifications(id, user_id, section, title, body, link, created_at) values (?,?,?,?,?,?,?)",
      [uid(), userId, section, title.slice(0, 160), body.slice(0, 300), link.slice(0, 200), now()],
    );
  } catch (e) {
    console.error("[notify]", e);
  }
}

/** Envoie la même notification à tous les membres de l'équipe. */
export async function notifyTeam(section: Section, title: string, body = "", link = "") {
  try {
    const team = await all<{ id: string }>("select id from profiles where role = 'equipe' and deleted_at is null");
    await Promise.all(team.map((t) => notifyUser(t.id, section, title, body, link)));
  } catch (e) {
    console.error("[notify]", e);
  }
}

/** E-mail à l'équipe (adresses TEAM_EMAILS) via Resend. Sans clé ou en cas d'échec : rien, sans bloquer. */
export async function emailTeam(subject: string, text: string) {
  const key = process.env.RESEND_API_KEY;
  const to = (process.env.TEAM_EMAILS || "contact@euliorix.com").split(",").map((e) => e.trim()).filter(Boolean);
  if (!key || !to.length) return;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.AUTH_EMAIL_FROM || "Euliorix <contact@euliorix.com>", to, subject, text }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error("[notify] e-mail équipe non envoyé", res.status);
  } catch {
    console.error("[notify] e-mail équipe non envoyé");
  }
}

export async function listFor(userId: string) {
  const [items, counts] = await Promise.all([
    all<Notification>("select id, section, title, body, link, created_at, read_at from notifications where user_id = ? order by created_at desc limit 40", [userId]),
    all<{ section: Section; n: number }>("select section, count(*) as n from notifications where user_id = ? and read_at is null group by section", [userId]),
  ]);
  const unread: Partial<Record<Section, number>> = {};
  for (const c of counts) unread[c.section] = Number(c.n);
  return { items, unread, total: counts.reduce((k, c) => k + Number(c.n), 0) };
}

/** Marque comme lues : tout, une rubrique, ou une liste précise. */
export async function markRead(userId: string, opts: { section?: string; ids?: string[] }) {
  const t = now();
  if (opts.ids?.length) {
    const ids = opts.ids.slice(0, 100).map(String);
    await run(`update notifications set read_at = ? where user_id = ? and read_at is null and id in (${ids.map(() => "?").join(",")})`, [t, userId, ...ids]);
  } else if (opts.section) {
    await run("update notifications set read_at = ? where user_id = ? and read_at is null and section = ?", [t, userId, opts.section]);
  } else {
    await run("update notifications set read_at = ? where user_id = ? and read_at is null", [t, userId]);
  }
}

/* ---------- Ce qui déclenche une notification, après chaque action réussie de l'espace ---------- */
type Who = { id: string; role: string; full_name: string; company: string; email: string };
const nameOf = (p: { company?: string; full_name?: string; email?: string } | null) => p?.company || p?.full_name || p?.email || "Un client";

export async function afterAction(action: string, me: Who, b: Record<string, unknown>) {
  try {
    const team = me.role === "equipe";
    const id = String(b.id ?? "");
    switch (action) {
      case "project.stage": {
        const p = await one<{ client_id: string; name: string; stage: number }>("select client_id, name, stage from projects where id = ?", [id]);
        if (p) await notifyUser(p.client_id, "projets", "Votre projet avance", p.name, `projet:${id}`);
        break;
      }
      case "deliverable.add": {
        const p = await one<{ client_id: string; name: string }>("select client_id, name from projects where id = ?", [String(b.pid)]);
        if (p) await notifyUser(p.client_id, "projets", "Nouvel élément à valider", `${String(b.name ?? "")} · ${p.name}`, `projet:${String(b.pid)}`);
        break;
      }
      case "deliverable.validate":
      case "deliverable.changes": {
        const d = await one<{ name: string; project_id: string }>("select name, project_id from deliverables where id = ?", [id]);
        if (d) await notifyTeam("projets", action === "deliverable.validate" ? `${nameOf(me)} a validé un élément` : `${nameOf(me)} demande des modifications`, d.name, `projet:${d.project_id}`);
        break;
      }
      case "ticket.create":
        if (!team) await notifyTeam("support", `Nouveau message de ${nameOf(me)}`, String(b.subject ?? ""), "support");
        break;
      case "ticket.reply": {
        const t = await one<{ client_id: string; subject: string }>("select client_id, subject from tickets where id = ?", [id]);
        if (!t) break;
        if (team) await notifyUser(t.client_id, "support", "L'équipe Euliorix vous a répondu", t.subject, "support");
        else await notifyTeam("support", `${nameOf(me)} a répondu`, t.subject, "support");
        break;
      }
      case "quote.request":
        await notifyTeam("devis", `Demande de devis de ${nameOf(me)}`, "Un client a composé son devis dans son espace.", "devis");
        break;
      case "quote.create":
        await notifyUser(String(b.client), "devis", "Un nouveau devis vous attend", "Ouvrez-le pour le relire et le signer en ligne.", "devis");
        break;
      case "quote.revise":
      case "quote.status": {
        const q = await one<{ number: string; client_id: string }>("select number, client_id from quotes where id = ?", [id]);
        if (!q) break;
        if (action === "quote.revise") await notifyUser(q.client_id, "devis", `Votre devis ${q.number} est prêt`, "Ouvrez-le pour le relire et le signer en ligne.", "devis");
        else await notifyUser(q.client_id, "devis", `Demande de devis ${q.number} non retenue`, "Écrivez-nous si vous souhaitez en parler ou adapter votre demande.", "devis");
        break;
      }
      case "quote.decline": {
        const q = await one<{ number: string; note: string }>("select number, note from quotes where id = ?", [id]);
        await notifyTeam("devis", `${nameOf(me)} a refusé le devis ${q?.number ?? ""}`.trim(), q?.note || "Aucun motif indiqué.", "devis");
        break;
      }
      case "quote.sign": {
        const q = await one<{ number: string }>("select number from quotes where id = ?", [id]);
        await notifyTeam("devis", `${nameOf(me)} a signé le devis ${q?.number ?? ""}`.trim(), "Aucun argent reçu pour l'instant : la facture d'acompte attend le paiement du client.", "devis");
        const inv = await one<{ number: string; label: string }>("select number, label from invoices where quote_id = ? order by created_at desc limit 1", [id]);
        if (inv) await notifyUser(me.id, "factures", `Facture ${inv.number} disponible`, inv.label, "factures");
        break;
      }
      case "invoice.create":
        await notifyUser(String(b.client), "factures", "Nouvelle facture", String(b.label ?? ""), "factures");
        break;
      case "payment.declare":
        await notifyTeam("factures", `${nameOf(me)} dit avoir payé`, "Pas encore confirmé : vérifiez que l'argent est bien arrivé sur votre compte.", "factures");
        break;
    }
  } catch (e) {
    console.error("[notify]", action, e);
  }
}
