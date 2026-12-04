import { NextResponse } from "next/server";
import { clientIp, verifyTurnstile } from "@/lib/turnstile";
import { AuthError, DELETED_MSG, cancelCode, findByEmail, issueCode, sendEmailCode } from "@/lib/auth";

export const runtime = "nodejs";

const isEmail = (s: string) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(s) && s.length <= 200;

/** Envoie un code de connexion par e-mail. */
export async function POST(req: Request) {
  try {
    const b = (await req.json()) as { channel?: string; target?: string; mode?: string; captcha?: string };
    if (!(await verifyTurnstile(b.captcha, clientIp(req)))) throw new AuthError("La vérification anti-robot a échoué. Merci de réessayer.");
    const mode = b.mode === "signup" ? "signup" : "login";
    if (b.channel === "email") {
      const email = String(b.target || "").trim().toLowerCase();
      if (!isEmail(email)) throw new AuthError("Cette adresse e-mail ne semble pas valide.");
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
