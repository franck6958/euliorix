import { NextResponse } from "next/server";
import { renderSVG } from "uqr";
import { closeOtherSessions, completeMfa, currentUser, pendingUser } from "@/lib/auth";
import { alertTeam, logSecurity, recentEvents } from "@/lib/audit";
import { guard, readJson, tooMany } from "@/lib/security";
import { checkTotp, disableTotp, enableTotp, startTotp, totpEnabled, useRecovery } from "@/lib/totp";
import { clientIp } from "@/lib/turnstile";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const no = (error: string, status = 400) => NextResponse.json({ error }, { status });
const LOCKED = "Trop d'essais. Réessayez dans 15 minutes.";

/** État de la sécurité du compte et journal (équipe seulement). */
export async function GET() {
  const me = await currentUser();
  if (!me || me.role !== "equipe") return no("Accès réservé à l'équipe", 403);
  return NextResponse.json({ enabled: await totpEnabled(me.id), events: await recentEvents() });
}

/**
 * verify  : second facteur à la connexion (code de l'application ou code de secours) ;
 * start / enable / disable : réglage depuis la rubrique Sécurité ; sessions : ferme les autres sessions.
 */
export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  try {
    const b = await readJson<{ action?: string; code?: string }>(req);
    const code = String(b.code || "").trim().slice(0, 20);
    const ip = clientIp(req);

    if (b.action === "verify") {
      const p = await pendingUser();
      if (!p) return no("La connexion a expiré. Recommencez.", 401);
      if (await tooMany(`2fa:${p.id}`, 8, 900)) return no(LOCKED, 429);
      const recovery = !/^\d{6}$/.test(code);
      if (!(recovery ? await useRecovery(p.id, code) : await checkTotp(p.id, code))) {
        await logSecurity("2fa_faux", p.email, ip);
        return no("Code incorrect. Attendez le code suivant dans votre application, puis réessayez.");
      }
      if (recovery) await logSecurity("secours_utilise", p.email, ip);
      await completeMfa(p, ip);
      return NextResponse.json({ ok: true });
    }

    const me = await currentUser();
    if (!me) return no("Votre session a expiré. Reconnectez-vous.", 401);
    if (me.role !== "equipe") return no("Accès réservé à l'équipe", 403);

    if (b.action === "sessions") {
      const count = await closeOtherSessions(me.id);
      await logSecurity("sessions_fermees", me.email, ip);
      return NextResponse.json({ ok: true, count });
    }
    if (b.action === "start") {
      const s = await startTotp(me.id, me.email);
      if (!s) return no("La double authentification est déjà active.");
      return NextResponse.json({ secret: s.secret, qr: `data:image/svg+xml;base64,${Buffer.from(renderSVG(s.uri)).toString("base64")}` });
    }
    if (b.action === "enable" || b.action === "disable") {
      if (await tooMany(`2fa:${me.id}`, 8, 900)) return no(LOCKED, 429);
      const on = await totpEnabled(me.id);
      if (on === (b.action === "enable")) return no(on ? "La double authentification est déjà active." : "La double authentification n'est pas active.");
      if (!(await checkTotp(me.id, code))) {
        await logSecurity("2fa_faux", me.email, ip);
        return no("Code incorrect. Attendez le code suivant dans votre application, puis réessayez.");
      }
      if (b.action === "enable") {
        const codes = await enableTotp(me.id);
        await closeOtherSessions(me.id); // les sessions ouvertes sans second facteur sont fermées
        await logSecurity("2fa_active", me.email, ip);
        await alertTeam(me.email, "double authentification activée", ip);
        return NextResponse.json({ ok: true, codes });
      }
      await disableTotp(me.id);
      await logSecurity("2fa_desactivee", me.email, ip);
      await alertTeam(me.email, "double authentification désactivée", ip);
      return NextResponse.json({ ok: true });
    }
    return no("Action inconnue");
  } catch (e) {
    if (e instanceof SyntaxError) return no("Demande invalide.");
    console.error("[auth/2fa]", e);
    return no("Une erreur est survenue. Réessayez dans un instant.", 500);
  }
}
