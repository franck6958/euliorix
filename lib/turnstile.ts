// Vérification Cloudflare Turnstile côté serveur (anti-robots, sans puzzle à résoudre).
// Doc : https://developers.cloudflare.com/turnstile/get-started/server-side-validation/

/** Clé secrète de test Cloudflare : accepte toujours. Utilisée seulement en développement. */
const TEST_SECRET = "1x0000000000000000000000000000000AA";

function secret() {
  return process.env.TURNSTILE_SECRET_KEY || (process.env.NODE_ENV !== "production" ? TEST_SECRET : "");
}

/**
 * Renvoie true si le jeton Turnstile est valide.
 * Sans clé secrète configurée en production, tout est refusé : un oubli de configuration
 * ne doit jamais ouvrir la porte aux robots.
 */
export async function verifyTurnstile(token: unknown, ip?: string | null): Promise<boolean> {
  const key = secret();
  if (!key) {
    console.error("[turnstile] TURNSTILE_SECRET_KEY absente en production : demande refusée");
    return false;
  }
  if (typeof token !== "string" || !token || token.length > 2048) return false;
  try {
    const form = new URLSearchParams({ secret: key, response: token });
    if (ip && ip !== "local") form.set("remoteip", ip);
    const res = await fetch("https://challenges.cloudflare.com/turnstile/v0/siteverify", { method: "POST", body: form });
    const json = (await res.json()) as { success?: boolean; "error-codes"?: string[] };
    if (!json.success) console.warn("[turnstile] refusé", json["error-codes"]);
    return Boolean(json.success);
  } catch (e) {
    console.error("[turnstile] vérification impossible", e);
    return false;
  }
}

/**
 * Adresse IP du visiteur derrière le CDN Hostinger : X-Real-IP, sinon la DERNIÈRE valeur de X-Forwarded-For
 * (celle ajoutée par le CDN). Les premières valeurs et CF-Connecting-IP peuvent être écrites par le visiteur :
 * s'y fier permettrait de contourner toutes les limites de tentatives.
 * https://www.hostinger.com/support/hostinger-cdn-visitor-ip-addresses-in-logs-and-analytics/
 */
export function clientIp(req: Request): string | null {
  const ip = req.headers.get("x-real-ip")?.trim() || req.headers.get("x-forwarded-for")?.split(",").pop()?.trim() || "";
  return /^[0-9a-fA-F:.]{3,45}$/.test(ip) ? ip : null;
}
