// Journal de sécurité et alertes. Côté serveur uniquement. Une erreur ici ne bloque jamais l'action principale.
import { all, now, run, uid } from "./db";
import { site } from "./data";

export type SecurityKind = "connexion_equipe" | "code_faux" | "connexion_bloquee" | "2fa_faux" | "2fa_active" | "2fa_desactivee" | "secours_utilise" | "sessions_fermees" | "paiement_saspay_refuse";

export async function logSecurity(kind: SecurityKind, target = "", ip: string | null = null, detail = "") {
  try {
    await run("insert into security_events(id, kind, target, ip, detail, created_at) values (?,?,?,?,?,?)", [uid(), kind, target.slice(0, 200), (ip || "").slice(0, 45), detail.slice(0, 300), now()]);
  } catch (e) {
    console.error("[securite]", kind, e instanceof Error ? e.message : "erreur");
  }
}

export const recentEvents = () =>
  all<{ id: string; kind: SecurityKind; target: string; ip: string; detail: string; created_at: string }>("select id, kind, target, ip, detail, created_at from security_events order by created_at desc limit 50");

/** Prévient par e-mail à chaque connexion (ou changement sensible) sur un compte de l'équipe. */
export async function alertTeam(email: string, title: string, ip: string | null) {
  const key = process.env.RESEND_API_KEY;
  if (!key || !email) return;
  const when = new Date().toLocaleString("fr-FR", { timeZone: "Africa/Douala", dateStyle: "long", timeStyle: "short" });
  const text = `${title}\n\nDate : ${when} (heure du Cameroun)\nAdresse IP : ${ip || "inconnue"}\n\nSi ce n'est pas vous : ouvrez ${site.url}/espace-client, rubrique Sécurité, fermez les autres sessions, puis changez le mot de passe de votre boîte e-mail.`;
  try {
    const res = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from: process.env.AUTH_EMAIL_FROM || "Euliorix <contact@euliorix.com>", to: [email], subject: `Sécurité Euliorix : ${title}`, text }),
      signal: AbortSignal.timeout(5000), // un service e-mail lent ne doit pas bloquer la connexion
    });
    if (!res.ok) console.error("[securite] alerte non envoyée", res.status);
  } catch {
    console.error("[securite] alerte non envoyée");
  }
}

export async function alertTeamLogin(email: string, ip: string | null) {
  await logSecurity("connexion_equipe", email, ip);
  await alertTeam(email, "nouvelle connexion à l'espace équipe", ip);
}
