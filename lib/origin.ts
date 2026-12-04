// Adresse publique du site, pour les liens de retour (Google) et les redirections.
// Derrière l'hébergeur, req.url contient l'adresse interne du serveur (ex. https://0.0.0.0:3000) :
// on se fie donc aux en-têtes du proxy, puis à l'adresse officielle du site en production.
import { site } from "./data";

export function publicOrigin(req: Request) {
  const host = req.headers.get("x-forwarded-host")?.split(",")[0].trim() || req.headers.get("host") || "";
  const proto = req.headers.get("x-forwarded-proto")?.split(",")[0].trim() || "https";
  // En local, on garde l'adresse de développement (http://localhost:3000).
  if (/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return `http://${host}`;
  if (process.env.NODE_ENV !== "production") return new URL(req.url).origin;
  // En ligne : seul un nom de domaine du site est accepté, sinon l'adresse officielle.
  const official = new URL(site.url);
  if (host === official.host || host === `www.${official.host}`) return `${proto === "http" ? "https" : proto}://${host}`;
  return official.origin;
}
