import { NextResponse } from "next/server";
import { currentUser } from "@/lib/auth";
import { isBot, record, type Hit } from "@/lib/analytics";
import { clientIp } from "@/lib/turnstile";
import { guard, readText, tooMany } from "@/lib/security";

export const runtime = "nodejs";

/**
 * Mesure d'audience : le navigateur signale l'arrivée, chaque page vue et un signal de présence toutes les 15 s.
 * L'équipe et les robots ne sont pas comptés. Sans consentement, ni identifiant ni adresse IP ne sont gardés.
 */
export async function POST(req: Request) {
  const blocked = guard(req);
  if (blocked) return blocked;
  const ua = req.headers.get("user-agent") || "";
  if (isBot(ua)) return NextResponse.json({ skip: true });
  const ip = clientIp(req);
  if (await tooMany(`t:${ip || "?"}`, 120, 60)) return NextResponse.json({ ok: false }, { status: 429 });
  const me = await currentUser().catch(() => null);
  if (me?.role === "equipe") return NextResponse.json({ skip: true });
  let h: Hit;
  try {
    h = JSON.parse(await readText(req, 4_000)) as Hit;
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
  if (!h || !["start", "page", "ping", "consent"].includes(h.k)) return NextResponse.json({ ok: false }, { status: 400 });
  const host = new URL(process.env.SITE_URL || req.url).hostname;
  try {
    const v = await record(h, { ua, ip, userId: me?.id ?? null, siteHost: host });
    return NextResponse.json({ v });
  } catch (e) {
    console.error("[audience]", e instanceof Error ? e.message : "erreur");
    return NextResponse.json({ ok: false }, { status: 500 });
  }
}
