import { NextResponse } from "next/server";
import { AuthError, checkCode, createProfile, createSession, findByEmail } from "@/lib/auth";
import { guard, readJson, tooMany } from "@/lib/security";
import { clientIp } from "@/lib/turnstile";

export const runtime = "nodejs";

/** Vérifie le code reçu, crée l'espace si besoin, puis ouvre la session. */
export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  try {
    if (await tooMany(`verify-ip:${clientIp(req) ?? "?"}`, 30, 900)) return NextResponse.json({ error: "Trop de tentatives. Réessayez dans 15 minutes." }, { status: 429 });
    const b = await readJson< { channel?: string; target?: string; code?: string; meta?: { full_name?: string; company?: string; phone?: string } }>(req);
    const code = String(b.code || "");
    if (!/^\d{6}$/.test(code)) throw new AuthError("Le code contient 6 chiffres.");
    const meta = b.meta || {};

    let user;
    if (b.channel === "email") {
      const email = String(b.target || "").trim().toLowerCase().slice(0, 200);
      // Au plus 10 essais de code par heure pour une même adresse, quels que soient l'IP et le nombre de codes demandés.
      if (await tooMany(`verify-mail:${email}`, 10, 3600)) return NextResponse.json({ error: "Trop de tentatives pour cette adresse. Réessayez dans une heure." }, { status: 429 });
      await checkCode(`mail:${email}`, code);
      user = (await findByEmail(email)) ?? (await createProfile({ ...meta, email }));
    } else {
      throw new AuthError("Demande invalide.");
    }
    await createSession(user.id);
    return NextResponse.json({ ok: true });
  } catch (e) {
    if (e instanceof AuthError) return NextResponse.json({ error: e.message }, { status: 400 });
    console.error("[auth/verify]", e);
    return NextResponse.json({ error: "Une erreur est survenue. Réessayez dans un instant." }, { status: 500 });
  }
}
