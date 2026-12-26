"use client";
/* ---------- Échanges avec le serveur (base Turso, jamais appelée depuis le navigateur) ---------- */
export type Result = { error: string | null; [k: string]: unknown };
export async function post(url: string, body: unknown): Promise<Result> {
  try {
    const res = await fetch(url, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
    return { ...json, error: res.ok ? null : String(json.error || "Une erreur est survenue") };
  } catch {
    return { error: "Connexion impossible. Vérifiez votre accès à Internet." };
  }
}
/** Action dans l'espace : le serveur vérifie les droits (client ou équipe) avant d'écrire. */
export const act = (action: string, payload: Record<string, unknown> = {}) => post("/api/espace", { action, ...payload });
export const signOut = () => post("/api/auth/logout", {}).then(() => window.location.reload());

const ERR: [RegExp, string][] = [
  [/signups not allowed|user not found/i, "Aucun espace n'existe encore avec ces informations. Choisissez « Créer mon espace »."],
  [/rate limit|too many|security purposes/i, "Trop de demandes en peu de temps. Réessayez dans quelques minutes."],
  [/invalid.*email|email.*invalid/i, "Cette adresse e-mail ne semble pas valide."],
  [/token has expired|invalid.*(otp|token)|otp.*(expired|invalid)/i, "Code incorrect ou expiré. Vérifiez les chiffres ou demandez un nouveau code."],
];
export const nice = (e: unknown) => {
  const m = e instanceof Error ? e.message : typeof e === "object" && e && "message" in e ? String((e as { message: unknown }).message) : String(e);
  return ERR.find(([r]) => r.test(m))?.[1] ?? m;
};
