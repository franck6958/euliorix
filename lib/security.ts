// Protections communes des routes API. Côté serveur uniquement.
// - limite de tentatives, enregistrée en base (elle tient entre plusieurs serveurs et après un redémarrage) ;
// - contrôle d'origine (anti-CSRF) : une action ne peut venir que d'une page du site ;
// - taille maximale du corps des requêtes.
import { NextResponse } from "next/server";
import { run } from "./db";
import { site } from "./data";

/**
 * Compte une tentative pour `key` et renvoie true si la limite est dépassée
 * (plus de `max` tentatives sur une fenêtre de `windowSec` secondes).
 */
export async function tooMany(key: string, max: number, windowSec: number) {
  const nowS = Math.floor(Date.now() / 1000);
  const r = await run(
    `insert into rate_limits(key, count, reset_at) values (?, 1, ?)
     on conflict(key) do update set
       count = case when rate_limits.reset_at <= ? then 1 else rate_limits.count + 1 end,
       reset_at = case when rate_limits.reset_at <= ? then excluded.reset_at else rate_limits.reset_at end
     returning count`,
    [key.slice(0, 300), nowS + windowSec, nowS, nowS],
  );
  return Number(r.rows[0]?.count ?? 0) > max;
}

/** Hôtes autorisés à appeler les routes API depuis un navigateur. */
function allowedHosts(req: Request) {
  const official = new URL(site.url).host;
  const hosts = new Set([official, `www.${official}`]);
  if (process.env.SITE_URL) {
    try { hosts.add(new URL(process.env.SITE_URL).host); } catch { /* adresse mal formée : ignorée */ }
  }
  // L'adresse à laquelle la requête est adressée (une page piégée, elle, arrive avec l'origine de son propre site).
  const h = req.headers.get("x-forwarded-host")?.split(",")[0].trim() || req.headers.get("host");
  if (h) hosts.add(h);
  return hosts;
}

/**
 * Anti-CSRF : refuse une requête envoyée depuis un autre site.
 * Les navigateurs ajoutent toujours l'en-tête Origin (et Sec-Fetch-Site) aux requêtes POST :
 * un site piégé ne peut donc pas faire agir un client connecté à son insu.
 */
export function crossSite(req: Request) {
  if (req.headers.get("sec-fetch-site") === "cross-site") return true;
  const origin = req.headers.get("origin");
  if (!origin) return false; // pas un navigateur (outil, serveur) : aucun cookie de victime à détourner
  try {
    return !allowedHosts(req).has(new URL(origin).host);
  } catch {
    return true;
  }
}

/** Taille maximale acceptée pour le corps d'une requête (l'avatar fait au plus ~150 Ko). */
export const MAX_BODY = 300_000;

/** Contrôles communs à toute route qui modifie quelque chose. Renvoie une réponse d'erreur, ou null si tout va bien. */
export function guard(req: Request): NextResponse | null {
  if (crossSite(req)) return NextResponse.json({ error: "Requête refusée." }, { status: 403 });
  if (Number(req.headers.get("content-length") || 0) > MAX_BODY) return NextResponse.json({ error: "Requête trop volumineuse." }, { status: 413 });
  return null;
}

/** Lit le corps JSON en refusant ce qui dépasse la taille maximale (même sans en-tête Content-Length). */
export async function readJson<T>(req: Request): Promise<T> {
  return JSON.parse(await readText(req)) as T;
}

/** Lit le corps morceau par morceau et s'arrête dès la limite : un envoi géant ne remplit jamais la mémoire du serveur. */
export async function readText(req: Request, max = MAX_BODY): Promise<string> {
  if (!req.body) return "";
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > max) {
      await reader.cancel().catch(() => undefined);
      throw new BodyTooLarge("Corps trop volumineux");
    }
    chunks.push(value);
  }
  return Buffer.concat(chunks).toString("utf8");
}
export class BodyTooLarge extends SyntaxError {}
