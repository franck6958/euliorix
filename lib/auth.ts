// Connexion à l'espace client : sessions, codes à usage unique, envoi par e-mail. Côté serveur uniquement.
import { cookies } from "next/headers";
import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { now, one, run, uid } from "./db";
import { notifyTeam } from "./notify";
import { alertTeamLogin, logSecurity } from "./audit";
import { totpEnabled } from "./totp";

export const SESSION_COOKIE = "euliorix_session";
const SESSION_DAYS = 30;
const TEAM_SESSION_DAYS = 7; // accès administrateur : session plus courte
const MFA_MINUTES = 10; // temps laissé pour saisir le second facteur
export const NONCE_COOKIE = "euliorix_code";
const CODE_MINUTES = 10;
const RESEND_SECONDS = 55;
const MAX_ATTEMPTS = 5;
/**
 * Adresses qui reçoivent les accès administrateur (rôle « équipe ») à la création de leur espace.
 * Variable d'environnement TEAM_EMAILS (séparées par des virgules) : le dépôt est public, on n'y écrit pas d'adresse personnelle.
 * Les comptes déjà créés gardent leur rôle, enregistré en base.
 */
export const TEAM_EMAILS = (process.env.TEAM_EMAILS || "contact@euliorix.com").split(",").map((e) => e.trim().toLowerCase()).filter(Boolean);
export const isTeamEmail = (email: string) => TEAM_EMAILS.includes(email.trim().toLowerCase());

export type Profile = {
  id: string; email: string; full_name: string; company: string; phone: string;
  role: "client" | "equipe"; notif_wa: number; notif_mail: number; created_at: string; deleted_at: string | null; avatar: string | null;
};

export class AuthError extends Error {}
export const DELETED_MSG = "Cet espace a été supprimé. Écrivez-nous pour le réactiver.";

const sha = (s: string) => createHash("sha256").update(s).digest("hex");

/* ---------- Sessions ---------- */
/** Ouvre une session. Équipe avec double authentification : elle reste sans effet tant que le second facteur n'est pas donné. */
export async function createSession(userId: string, ip: string | null = null): Promise<{ mfa: boolean }> {
  const p = await one<{ deleted_at: string | null; role: string; email: string }>("select deleted_at, role, email from profiles where id = ?", [userId]);
  if (!p) throw new AuthError("Compte introuvable.");
  if (p.deleted_at) throw new AuthError(DELETED_MSG);
  await purgeExpired().catch((e) => console.error("[auth] purge", e));
  const mfa = p.role === "equipe" && (await totpEnabled(userId));
  await openSession(userId, mfa ? { ms: MFA_MINUTES * 60e3, ok: 0 } : { ms: (p.role === "equipe" ? TEAM_SESSION_DAYS : SESSION_DAYS) * 864e5, ok: 1 });
  if (p.role === "equipe" && !mfa) await alertTeamLogin(p.email, ip);
  return { mfa };
}

async function openSession(userId: string, o: { ms: number; ok: 0 | 1 }) {
  const token = randomBytes(32).toString("base64url");
  const expires = new Date(Date.now() + o.ms);
  await run("insert into sessions(token_hash, user_id, expires_at, created_at, mfa_ok) values (?,?,?,?,?)", [sha(token), userId, expires.toISOString(), now(), o.ok]);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "lax", path: "/", expires,
  });
}

export const currentUser = () => sessionUser(1);
/** Personne qui a passé la première étape et doit encore donner son second facteur. */
export const pendingUser = () => sessionUser(0);
export const mfaPending = async () => Boolean(await pendingUser());

/** Second facteur validé : la session en attente est remplacée par une session complète (nouveau jeton). */
export async function completeMfa(user: Profile, ip: string | null) {
  await destroySession();
  await openSession(user.id, { ms: TEAM_SESSION_DAYS * 864e5, ok: 1 });
  await alertTeamLogin(user.email, ip);
}

/** Ferme toutes les autres sessions de cette personne. */
export async function closeOtherSessions(userId: string) {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  const r = await run("delete from sessions where user_id = ? and token_hash <> ?", [userId, token ? sha(token) : ""]);
  return r.rowsAffected;
}

async function sessionUser(ok: 0 | 1): Promise<Profile | null> {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return one<Profile>(
    "select p.* from sessions s join profiles p on p.id = s.user_id where s.token_hash = ? and s.expires_at > ? and s.mfa_ok = ? and p.deleted_at is null",
    [sha(token), now(), ok],
  );
}

export async function destroySession() {
  const jar = await cookies();
  const token = jar.get(SESSION_COOKIE)?.value;
  if (token) await run("delete from sessions where token_hash = ?", [sha(token)]);
  jar.delete(SESSION_COOKIE);
}

/* ---------- Comptes ---------- */
export const findByEmail = (email: string) => one<Profile>("select * from profiles where lower(email) = ? order by created_at limit 1", [email.toLowerCase()]);

export async function createProfile(p: { email?: string; full_name?: string; company?: string; phone?: string }) {
  const id = uid();
  const email = (p.email || "").trim().toLowerCase().slice(0, 200);
  await run(
    "insert into profiles(id, email, full_name, company, phone, role, created_at) values (?,?,?,?,?,?,?)",
    [id, email, (p.full_name || "").trim().slice(0, 100), (p.company || "").trim().slice(0, 100), (p.phone || "").trim().slice(0, 30), isTeamEmail(email) ? "equipe" : "client", now()],
  );
  if (!isTeamEmail(email)) await notifyTeam("clients", "Nouveau client inscrit", (p.company || p.full_name || email || p.phone || "").trim(), "clients");
  return (await one<Profile>("select * from profiles where id = ?", [id]))!;
}

/* ---------- Codes à usage unique (e-mail) ---------- */

/** Vérifie le délai entre deux envois pour une même adresse ou un même numéro. */
export async function checkResendDelay(target: string) {
  const row = await one<{ sent_at: string }>("select sent_at from login_codes where target = ?", [target]);
  if (row && Date.now() - Date.parse(row.sent_at) < RESEND_SECONDS * 1000) throw new AuthError("Trop de demandes en peu de temps. Réessayez dans une minute.");
}

export async function issueCode(target: string) {
  await checkResendDelay(target);
  // Le code n'est utilisable que dans le navigateur qui l'a demandé : personne d'autre ne peut épuiser les essais du titulaire.
  const nonce = randomBytes(24).toString("base64url");
  (await cookies()).set(NONCE_COOKIE, nonce, { httpOnly: true, secure: process.env.NODE_ENV === "production", sameSite: "strict", path: "/api/auth", maxAge: CODE_MINUTES * 60 });
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  await run(
    `insert into login_codes(target, code_hash, expires_at, attempts, sent_at, nonce) values (?,?,?,0,?,?)
     on conflict(target) do update set code_hash = excluded.code_hash, expires_at = excluded.expires_at, attempts = 0, sent_at = excluded.sent_at, nonce = excluded.nonce`,
    [target, sha(`${target}:${code}`), new Date(Date.now() + CODE_MINUTES * 60e3).toISOString(), now(), sha(nonce)],
  );
  return code;
}

export const cancelCode = (target: string) => run("delete from login_codes where target = ?", [target]);

/** Vrai si ce navigateur est bien celui qui a demandé le code. */
export async function sameBrowser(target: string) {
  const nonce = (await cookies()).get(NONCE_COOKIE)?.value;
  if (!nonce) return false;
  return Boolean(await one("select target from login_codes where target = ? and nonce = ?", [target, sha(nonce)]));
}

export async function checkCode(target: string, code: string) {
  const row = await one<{ code_hash: string; expires_at: string; attempts: number }>("select code_hash, expires_at, attempts from login_codes where target = ?", [target]);
  if (!row || Date.parse(row.expires_at) < Date.now() || Number(row.attempts) >= MAX_ATTEMPTS) throw new AuthError("Code incorrect ou expiré. Demandez un nouveau code.");
  // L'essai est compté avant la comparaison : des envois simultanés ne peuvent pas dépasser la limite.
  const used = await run("update login_codes set attempts = attempts + 1 where target = ? and attempts < ?", [target, MAX_ATTEMPTS]);
  if (!used.rowsAffected) throw new AuthError("Code incorrect ou expiré. Demandez un nouveau code.");
  const a = Buffer.from(sha(`${target}:${code}`));
  const b = Buffer.from(row.code_hash);
  if (a.length !== b.length || !timingSafeEqual(a, b)) {
    await logSecurity("code_faux", target.replace(/^mail:/, ""));
    throw new AuthError("Code incorrect. Vérifiez les chiffres ou demandez un nouveau code.");
  }
  // Usage unique : si deux demandes arrivent avec le bon code, une seule réussit.
  const done = await run("delete from login_codes where target = ? and code_hash = ?", [target, row.code_hash]);
  if (!done.rowsAffected) throw new AuthError("Code incorrect ou expiré. Demandez un nouveau code.");
}

export async function sendEmailCode(email: string, code: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key) throw new AuthError("La connexion par e-mail n'est pas encore activée. Utilisez Google.");
  const from = process.env.AUTH_EMAIL_FROM || process.env.DEVIS_EMAIL_FROM || "Euliorix <contact@euliorix.com>";
  const html = `<div style="font-family:sans-serif;max-width:460px;margin:auto;padding:24px;color:#1a0b1f">
<h2 style="color:#5F1D6D;margin:0 0 12px">Votre code de connexion</h2>
<p>Voici votre code pour accéder à votre espace client Euliorix :</p>
<p style="font-size:32px;letter-spacing:8px;font-weight:bold;color:#5F1D6D;background:#f6f1f7;padding:16px;text-align:center;border-radius:12px">${code}</p>
<p style="color:#666;font-size:13px">Il est valable ${CODE_MINUTES} minutes. Si vous n'avez rien demandé, ignorez simplement cet e-mail.</p></div>`;
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from, to: [email], subject: `${code} est votre code Euliorix`, html, text: `Votre code Euliorix : ${code} (valable ${CODE_MINUTES} minutes).` }),
  });
  if (!res.ok) {
    console.error("[auth] Resend", res.status, await res.text());
    throw new AuthError("L'e-mail n'a pas pu être envoyé. Réessayez dans un instant.");
  }
}

/** Nettoyage à chaque connexion : sessions et codes expirés, compteurs périmés (ils contiennent des IP), journal de plus de 90 jours. */
export async function purgeExpired() {
  await run("delete from sessions where expires_at < ?", [now()]);
  await run("delete from login_codes where expires_at < ?", [now()]);
  await run("delete from rate_limits where reset_at < ?", [Math.floor(Date.now() / 1000)]);
  await run("delete from security_events where created_at < ?", [new Date(Date.now() - 90 * 864e5).toISOString()]);
}
