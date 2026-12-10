import { NextResponse } from "next/server";
import { clientIp, verifyTurnstile } from "@/lib/turnstile";
import { AuthError, DELETED_MSG, cancelCode, findByEmail, issueCode, sendEmailCode } from "@/lib/auth";
import { guard, readJson, tooMany } from "@/lib/security";

export const runtime = "nodejs";

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 200;

/** Envoie un code de connexion par e-mail. */
export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  try {
    const b = await readJson<{ channel?: string; target?: string; mode?: string; captcha?: string }>(req);
    if (await tooMany(`code-ip:${clientIp(req) ?? "?"}`, 20, 3600)) return NextResponse.json({ error: "Trop de demandes. Réessayez dans une heure." }, { status: 429 });
    if (!(await verifyTurnstile(b.captcha, clientIp(req)))) throw new AuthError("La vérification anti-robot a échoué. Merci de réessayer.");
    const mode = b.mode === "signup" ? "signup" : "login";
    if (b.channel === "email") {
      const email = String(b.target || "").trim().toLowerCase();
      if (!isEmail(email)) throw new AuthError("Cette adresse e-mail ne semble pas valide.");
      // Au plus 5 codes par heure pour une même adresse : limite les essais au hasard et les envois abusifs.
      if (await tooMany(`code-mail:${email}`, 5, 3600)) return NextResponse.json({ error: "Trop de codes demandés pour cette adresse. Réessayez dans une heure." }, { status: 429 });
      const existing = await findByEmail(email);
      if (existing?.deleted_at) throw new AuthError(DELETED_MSG);
      if (mode === "login" && !existing) throw new AuthError("Aucun espace n'existe encore avec ces informations. Choisissez « Créer mon espace ».");
      const code = await issueCode(`mail:${email}`);
      try {
        await sendEmailCode(email, code);
      } catch (e) {
        await cancelCode(`mail:${email}`); // l'envoi a échoué : on peut réessayer tout de suite
        throw e;
      }
    } else {
      throw new AuthError("Demande invalide.");
    }
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[auth/code]", e);
    return NextResponse.json({ error: "Une erreur est survenue. Réessayez dans un instant." }, { status: 500 });
  }
}
